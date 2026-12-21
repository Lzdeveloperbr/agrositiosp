import { useEffect, useRef, useState } from "react";
import { useFazenda } from "@/lib/cloud/fazenda";
import type { ClienteNuvem } from "@/lib/cloud/client";
import { EVENTO_SALVO } from "@/lib/lancamento-rapido";
import { calcularSilo, CFG_PADRAO, type Linhagem, type Sexo, type SiloCalc } from "@/lib/silo";
import type { Lote } from "@/lib/types";
import type { Database } from "@/integrations/supabase/types";

type Medicao = Database["public"]["Tables"]["lote_medicoes"]["Row"];

async function buscarOperacao(client: ClienteNuvem, loteId: string) {
  const [ent, pes, conf, med] = await Promise.all([
    client
      .from("entregas_racao")
      .select("id,data,quantidade_kg")
      .eq("lote_id", loteId)
      .order("data"),
    client
      .from("silo_pesagens")
      .select("id,medido_em,estoque_kg")
      .eq("lote_id", loteId)
      .order("medido_em"),
    client
      .from("silo_config")
      .select("*")
      .eq("lote_id", loteId)
      .order("updated_at", { ascending: false })
      .limit(1),
    client
      .from("lote_medicoes")
      .select("*")
      .eq("lote_id", loteId)
      .order("data", { ascending: false })
      .limit(30),
  ]);
  if ([ent, pes, conf, med].some((r) => r.error)) return null;
  return {
    entregas: ent.data ?? [],
    pesagens: pes.data ?? [],
    config: conf.data?.[0] ?? null,
    medicoes: (med.data ?? []) as Medicao[],
  };
}

const emAndamento = new Map<string, ReturnType<typeof buscarOperacao>>();
const recentes = new Map<string, { em: number; p: ReturnType<typeof buscarOperacao> }>();
/** Quanto tempo um painel que acaba de abrir aproveita a leitura feita por outro. */
const RECENTE_MS = 10_000;

/**
 * Esquece as leituras feitas e em andamento: a próxima busca do zero, já com o que acabou de
 * ser gravado. Chamada por quem grava entregas, pesagens ou configuração do silo.
 */
export function esquecerLeituras() {
  emAndamento.clear();
  recentes.clear();
}

// Um lançamento salvo (ou a fila do aparelho enviada) muda entradas e medições do lote.
if (typeof window !== "undefined") window.addEventListener(EVENTO_SALVO, esquecerLeituras);

/**
 * Lê entregas, pesagens e configuração do silo e as medições do lote uma vez para os painéis
 * abertos juntos (a Central mostra o piloto automático e o cartão do lote), para não baixar as
 * mesmas tabelas duas vezes em conexões lentas. Quem pede enquanto uma leitura está em andamento
 * recebe a mesma; `aceitarRecente` (um painel que acaba de abrir) também aproveita a que terminou
 * há poucos segundos. Uma releitura pedida depois disso, ou depois de uma gravação, busca de novo.
 */
export function lerOperacao(
  client: ClienteNuvem,
  fazendaId: string,
  loteId: string,
  aceitarRecente = false,
) {
  const chave = `${fazendaId}:${loteId}`;
  const atual = emAndamento.get(chave);
  if (atual) return atual;
  const recente = aceitarRecente ? recentes.get(chave) : undefined;
  if (recente && Date.now() - recente.em < RECENTE_MS) return recente.p;
  const em = Date.now();
  const p = buscarOperacao(client, loteId);
  emAndamento.set(chave, p);
  const terminar = (ok: boolean) => {
    // Esquecida no meio do caminho (houve gravação): não vale como recente.
    if (emAndamento.get(chave) !== p) return;
    emAndamento.delete(chave);
    if (ok) recentes.set(chave, { em, p });
    else recentes.delete(chave);
  };
  p.then(
    (linhas) => terminar(!!linhas),
    () => terminar(false),
  );
  return p;
}

/** `tick`: muda quando o painel quer reler (relógio, lançamento salvo, entrega nova). */
export function usePoultryOperation(lote: Lote | null, tick: number | string) {
  const { client, fazendaId } = useFazenda();
  /** Lote cujos dados este painel já recebeu: daí em diante, toda leitura é nova. */
  const recebidoRef = useRef<string | null>(null);
  const [state, setState] = useState<{
    silo: SiloCalc | null;
    medicoes: Medicao[];
    error: string | null;
    linhagem: Linhagem;
    sexo: Sexo;
    /** Leitura em andamento: silo nulo ainda não quer dizer lote sem entregas. */
    carregando: boolean;
    /** Lote a que silo e medições pertencem. */
    loteId: string | null;
  }>({
    silo: null,
    medicoes: [],
    error: null,
    linhagem: "ross_ap95",
    sexo: "misto",
    carregando: !!lote,
    loteId: null,
  });
  useEffect(() => {
    let cancelled = false;
    if (!lote || !fazendaId) {
      recebidoRef.current = null;
      setState({
        silo: null,
        medicoes: [],
        error: null,
        linhagem: "ross_ap95",
        sexo: "misto",
        carregando: !!lote,
        loteId: null,
      });
      return;
    }
    // Releitura do mesmo lote mantém os números na tela até chegar a nova; outro lote começa vazio
    // e pode aproveitar a leitura que outro painel acabou de fazer.
    const primeira = recebidoRef.current !== lote.id;
    setState((prev) =>
      prev.loteId === lote.id
        ? { ...prev, error: null, carregando: true }
        : { ...prev, silo: null, medicoes: [], error: null, carregando: true, loteId: lote.id },
    );
    void (async () => {
      const linhas = await lerOperacao(client, fazendaId, lote.id, primeira);
      if (cancelled) return;
      if (!linhas) {
        setState((prev) => ({
          ...prev,
          error: "Não foi possível atualizar silo e medições.",
          carregando: false,
        }));
        return;
      }
      const linhagem: Linhagem = lote.linhagem ?? "ross_ap95";
      const sexo: Sexo = lote.sexo ?? "misto";
      const c = linhas.config;
      const cfg = c
        ? {
            capacidadeKg: Number(c.capacidade_kg),
            capacidadeOperacionalKg: c.capacidade_operacional_kg,
            estoqueMinimoKg: Number(c.estoque_minimo_kg),
            margemSegurancaKg: Number(c.margem_seguranca_kg),
            cargaPadraoKg: Number(c.carga_padrao_kg),
            leadTimeHoras: Number(c.lead_time_horas),
            erroBalancaKg: Number(c.erro_balanca_kg),
            perdaPct: Number(c.perda_pct),
          }
        : CFG_PADRAO;
      const silo =
        linhas.entregas.length || linhas.pesagens.length
          ? calcularSilo({
              agora: new Date(),
              alojamento: lote.dataEntrada,
              qtdInicial: lote.quantidadeInicial,
              previsaoAbateDias: lote.previsaoAbateDias,
              linhagem,
              sexo,
              entries: lote.entries,
              entregas: linhas.entregas.map((e) => ({
                id: e.id,
                data: e.data,
                kg: Number(e.quantidade_kg),
              })),
              pesagens: linhas.pesagens.map((p) => ({
                id: p.id,
                medidoEm: p.medido_em,
                kg: Number(p.estoque_kg),
              })),
              cfg,
            })
          : null;
      recebidoRef.current = lote.id;
      setState({
        silo,
        medicoes: linhas.medicoes,
        error: null,
        linhagem,
        sexo,
        carregando: false,
        loteId: lote.id,
      });
    })().catch(() => {
      if (!cancelled)
        setState((prev) => ({
          ...prev,
          error: "Falha na atualização da granja.",
          carregando: false,
        }));
    });
    return () => {
      cancelled = true;
    };
  }, [client, fazendaId, lote, tick]);
  return state;
}
