import type { Tables } from "@/integrations/supabase/types";
// Camada de sync: useLocalStorage virou useCloud — mesma assinatura [items, setItems],
// mas guarda no Supabase com realtime e mapeia camelCase <-> snake_case.
import { useCallback, useSyncExternalStore } from "react";
import type { ClienteNuvem } from "@/lib/cloud/client";
import { toast } from "sonner";
import { useFazenda } from "@/lib/cloud/fazenda";
import type {
  Lote,
  Medidor,
  Animal,
  Pasto,
  DiarioEntry,
  Tarefa,
  ItemEstoque,
  Lancamento,
  Maquina,
  Chuva,
  Monitoramento,
  Compra,
} from "@/lib/types";
import type { Plantio } from "@/lib/agro";

// ====== mapeamento por tabela ======
// Cada tabela converte a linha tipada do banco (Tables<"tabela">) para o tipo do app e vice-versa.
type Mapper<T, R = Record<string, unknown>> = {
  toRow: (v: T) => Record<string, unknown>;
  fromRow: (r: R) => T;
};

// Lote: campos camelCase no app, snake_case no DB
const loteMap: Mapper<Lote, Tables<"lotes">> = {
  toRow: (l) => ({
    id: l.id,
    numero: l.numero,
    data_entrada: l.dataEntrada,
    quantidade_inicial: l.quantidadeInicial,
    integradora: l.integradora,
    previsao_abate_dias: l.previsaoAbateDias,
    percentual_lucro: l.percentualLucro,
    preco_kg_vivo: l.precoKgVivo ?? null,
    encerrado: !!l.encerrado,
    entries: l.entries,
    aplicacoes: l.aplicacoes ?? [],
    linhagem: l.linhagem ?? "ross_ap95",
    sexo: l.sexo ?? "misto",
    galpao: l.galpao ?? null,
  }),
  fromRow: (r) => ({
    id: r.id,
    numero: r.numero,
    dataEntrada: r.data_entrada,
    quantidadeInicial: r.quantidade_inicial,
    integradora: r.integradora ?? "",
    previsaoAbateDias: r.previsao_abate_dias,
    percentualLucro: Number(r.percentual_lucro),
    precoKgVivo: r.preco_kg_vivo ?? undefined,
    encerrado: !!r.encerrado,
    entries: (r.entries ?? []) as unknown as Lote["entries"],
    aplicacoes: (r.aplicacoes ?? []) as unknown as Lote["aplicacoes"],
    linhagem: (r.linhagem ?? "ross_ap95") as unknown as Lote["linhagem"],
    sexo: (r.sexo ?? "misto") as unknown as Lote["sexo"],
    galpao: r.galpao ?? undefined,
  }),
};

const medidorMap: Mapper<Medidor, Tables<"medidores">> = {
  toRow: (m) => ({
    id: m.id,
    nome: m.nome,
    codigo_instalacao: m.codigoInstalacao,
    codigo_relogio: m.codigoRelogio,
    leituras: m.leituras,
  }),
  fromRow: (r) => ({
    id: r.id,
    nome: r.nome,
    codigoInstalacao: r.codigo_instalacao ?? "",
    codigoRelogio: r.codigo_relogio ?? "",
    leituras: (r.leituras ?? []) as unknown as Medidor["leituras"],
  }),
};

const animalMap: Mapper<Animal, Tables<"animais">> = {
  toRow: (a) => ({
    id: a.id,
    brinco: a.brinco,
    nome: a.nome ?? null,
    sexo: a.sexo,
    raca: a.raca ?? null,
    categoria: a.categoria ?? null,
    nascimento: a.nascimento ?? null,
    peso_entrada_kg: a.pesoEntradaKg ?? null,
    data_entrada: a.dataEntrada,
    origem: a.origem ?? null,
    preco_compra: a.precoCompra ?? null,
    pasto_id: a.pastoId ?? null,
    status: a.status,
    saida_data: a.saidaData ?? null,
    saida_motivo: a.saidaMotivo ?? null,
    preco_venda: a.precoVenda ?? null,
    peso_venda_kg: a.pesoVendaKg ?? null,
    observacoes: a.observacoes ?? null,
    pesagens: a.pesagens,
    sanidade: a.sanidade,
  }),
  fromRow: (r) => ({
    id: r.id,
    brinco: r.brinco,
    nome: r.nome ?? undefined,
    sexo: r.sexo as unknown as Animal["sexo"],
    raca: r.raca ?? undefined,
    categoria: (r.categoria ?? undefined) as unknown as Animal["categoria"],
    nascimento: r.nascimento ?? undefined,
    pesoEntradaKg: r.peso_entrada_kg ?? undefined,
    dataEntrada: r.data_entrada,
    origem: (r.origem ?? undefined) as unknown as Animal["origem"],
    precoCompra: r.preco_compra ?? undefined,
    pastoId: r.pasto_id ?? undefined,
    status: r.status as unknown as Animal["status"],
    saidaData: r.saida_data ?? undefined,
    saidaMotivo: r.saida_motivo ?? undefined,
    precoVenda: r.preco_venda ?? undefined,
    pesoVendaKg: r.peso_venda_kg ?? undefined,
    observacoes: r.observacoes ?? undefined,
    pesagens: (r.pesagens ?? []) as unknown as Animal["pesagens"],
    sanidade: (r.sanidade ?? []) as unknown as Animal["sanidade"],
    reproducao: (r.reproducao ?? []) as unknown as Animal["reproducao"],
  }),
};
// Adiciona reproducao no toRow do animal
const _origAnimalToRow = animalMap.toRow;
animalMap.toRow = (a: Animal) => ({ ..._origAnimalToRow(a), reproducao: a.reproducao ?? [] });

const pastoMap: Mapper<Pasto, Tables<"pastos">> = {
  toRow: (p) => ({
    id: p.id,
    nome: p.nome,
    area_ha: p.areaHa ?? null,
    capacidade: p.capacidade ?? null,
    observacoes: p.observacoes ?? null,
  }),
  fromRow: (r) => ({
    id: r.id,
    nome: r.nome,
    areaHa: r.area_ha ?? undefined,
    capacidade: r.capacidade ?? undefined,
    observacoes: r.observacoes ?? undefined,
  }),
};

const diarioMap: Mapper<DiarioEntry, Tables<"diario">> = {
  toRow: (d) => ({
    id: d.id,
    data: d.data,
    titulo: d.titulo,
    categoria: d.categoria,
    texto: d.texto,
    clima: d.clima ?? null,
    gps: d.gps ?? null,
    fotos: d.fotos,
  }),
  fromRow: (r) => ({
    id: r.id,
    data: r.data,
    titulo: r.titulo,
    categoria: r.categoria as unknown as DiarioEntry["categoria"],
    texto: r.texto ?? "",
    clima: (r.clima ?? undefined) as unknown as DiarioEntry["clima"],
    gps: (r.gps ?? undefined) as unknown as DiarioEntry["gps"],
    fotos: (r.fotos ?? []) as unknown as DiarioEntry["fotos"],
  }),
};

const tarefaMap: Mapper<Tarefa, Tables<"tarefas">> = {
  toRow: (t) => ({
    id: t.id,
    titulo: t.titulo,
    descricao: t.descricao ?? null,
    vencimento: t.vencimento ?? null,
    prioridade: t.prioridade,
    categoria: t.categoria,
    concluida: t.concluida,
  }),
  fromRow: (r) => ({
    id: r.id,
    titulo: r.titulo,
    descricao: r.descricao ?? undefined,
    vencimento: r.vencimento ?? undefined,
    prioridade: r.prioridade as unknown as Tarefa["prioridade"],
    categoria: r.categoria as unknown as Tarefa["categoria"],
    concluida: !!r.concluida,
    criadaEm: r.created_at,
  }),
};

const estoqueMap: Mapper<ItemEstoque, Tables<"estoque">> = {
  toRow: (i) => ({
    id: i.id,
    nome: i.nome,
    categoria: i.categoria,
    unidade: i.unidade,
    quantidade: i.quantidade,
    minimo: i.minimo ?? null,
    observacoes: i.observacoes ?? null,
    lote_id: i.loteId ?? null,
    movimentacoes: i.movimentacoes,
  }),
  fromRow: (r) => ({
    id: r.id,
    nome: r.nome,
    categoria: r.categoria as unknown as ItemEstoque["categoria"],
    unidade: r.unidade,
    quantidade: Number(r.quantidade),
    minimo: r.minimo ?? undefined,
    observacoes: r.observacoes ?? undefined,
    loteId: r.lote_id ?? undefined,
    movimentacoes: (r.movimentacoes ?? []) as unknown as ItemEstoque["movimentacoes"],
  }),
};

const finMap: Mapper<Lancamento, Tables<"financeiro">> = {
  toRow: (l) => ({
    id: l.id,
    data: l.data,
    tipo: l.tipo,
    categoria: l.categoria,
    descricao: l.descricao,
    valor: l.valor,
    modulo: l.modulo ?? null,
    vencimento: l.vencimento ?? null,
    status: l.status ?? "pago",
    data_pagamento: l.dataPagamento ?? null,
  }),
  fromRow: (r) => ({
    id: r.id,
    data: r.data,
    tipo: r.tipo as unknown as Lancamento["tipo"],
    categoria: r.categoria,
    descricao: r.descricao,
    valor: Number(r.valor),
    modulo: (r.modulo ?? undefined) as unknown as Lancamento["modulo"],
    vencimento: r.vencimento ?? undefined,
    status: (r.status ?? "pago") as Lancamento["status"],
    dataPagamento: r.data_pagamento ?? undefined,
  }),
};

const maquinaMap: Mapper<Maquina, Tables<"maquinas">> = {
  toRow: (m) => ({
    id: m.id,
    nome: m.nome,
    tipo: m.tipo,
    marca: m.marca ?? null,
    modelo: m.modelo ?? null,
    ano: m.ano ?? null,
    placa: m.placa ?? null,
    horimetro: m.horimetro,
    observacoes: m.observacoes ?? null,
    abastecimentos: m.abastecimentos,
    manutencoes: m.manutencoes,
  }),
  fromRow: (r) => ({
    id: r.id,
    nome: r.nome,
    tipo: r.tipo as unknown as Maquina["tipo"],
    marca: r.marca ?? undefined,
    modelo: r.modelo ?? undefined,
    ano: r.ano ?? undefined,
    placa: r.placa ?? undefined,
    horimetro: Number(r.horimetro ?? 0),
    observacoes: r.observacoes ?? undefined,
    abastecimentos: (r.abastecimentos ?? []) as unknown as Maquina["abastecimentos"],
    manutencoes: (r.manutencoes ?? []) as unknown as Maquina["manutencoes"],
  }),
};
const chuvaMap: Mapper<Chuva, Tables<"chuvas">> = {
  toRow: (c) => ({
    id: c.id,
    data: c.data,
    mm: c.mm,
    local: c.local ?? null,
    observacoes: c.observacoes ?? null,
  }),
  fromRow: (r) => ({
    id: r.id,
    data: r.data,
    mm: Number(r.mm),
    local: r.local ?? undefined,
    observacoes: r.observacoes ?? undefined,
  }),
};
const monitMap: Mapper<Monitoramento, Tables<"monitoramentos">> = {
  toRow: (m) => ({
    id: m.id,
    data: m.data,
    modulo: m.modulo,
    alvo: m.alvo,
    severidade: m.severidade,
    acao: m.acao ?? null,
    produto: m.produto ?? null,
    dose: m.dose ?? null,
    local: m.local ?? null,
    gps: m.gps ?? null,
    fotos: m.fotos,
    observacoes: m.observacoes ?? null,
  }),
  fromRow: (r) => ({
    id: r.id,
    data: r.data,
    modulo: r.modulo as unknown as Monitoramento["modulo"],
    alvo: r.alvo,
    severidade: r.severidade as unknown as Monitoramento["severidade"],
    acao: r.acao ?? undefined,
    produto: r.produto ?? undefined,
    dose: r.dose ?? undefined,
    local: r.local ?? undefined,
    gps: (r.gps ?? undefined) as unknown as Monitoramento["gps"],
    fotos: (r.fotos ?? []) as unknown as Monitoramento["fotos"],
    observacoes: r.observacoes ?? undefined,
  }),
};
const compraMap: Mapper<Compra, Tables<"compras">> = {
  toRow: (c) => ({
    id: c.id,
    data: c.data,
    fornecedor: c.fornecedor ?? null,
    status: c.status,
    solicitante: c.solicitante ?? null,
    itens: c.itens,
    total: c.total,
    data_pedido: c.dataPedido ?? null,
    data_recebimento: c.dataRecebimento ?? null,
    observacoes: c.observacoes ?? null,
  }),
  fromRow: (r) => ({
    id: r.id,
    data: r.data,
    fornecedor: r.fornecedor ?? undefined,
    status: r.status as unknown as Compra["status"],
    solicitante: r.solicitante ?? undefined,
    itens: (r.itens ?? []) as unknown as Compra["itens"],
    total: Number(r.total ?? 0),
    dataPedido: r.data_pedido ?? undefined,
    dataRecebimento: r.data_recebimento ?? undefined,
    observacoes: r.observacoes ?? undefined,
  }),
};

// ====== loja compartilhada por tabela ======
// Todos os componentes que leem a mesma tabela da mesma granja usam uma única leitura e um único
// canal realtime (antes cada componente baixava a tabela inteira: a central lia lotes 18 vezes ao
// abrir). Sem ouvintes, a loja dura mais 60 s para a troca de tela ser instantânea; é relida ao
// voltar a ter ouvintes, ao reabrir o app depois de um tempo e quando a conexão volta.
/** "carregando" até a primeira leitura; "erro" só se ela falhou e ainda não há dados. */
export type EstadoCarga = "carregando" | "pronto" | "erro";

/** Estado de uma tela que depende de várias tabelas: pronta só quando todas chegaram. */
export function estadoConjunto(...estados: EstadoCarga[]): EstadoCarga {
  if (estados.includes("erro")) return "erro";
  return estados.includes("carregando") ? "carregando" : "pronto";
}

type Loja = {
  items: unknown[];
  ouvintes: Set<() => void>;
  lendo: boolean;
  lidoEm: number;
  alteradoEm: number;
  estado: EstadoCarga;
  falhas: number;
  reler: () => void;
  fechar: () => void;
  timer?: ReturnType<typeof setTimeout>;
  novaTentativa?: ReturnType<typeof setTimeout>;
};

const LOJA_VAZIA: never[] = [];
const lojas = new Map<string, Loja>();
const SOBREVIDA_MS = 60_000;
const RELER_APOS_MS = 15_000;

function avisar(loja: Loja) {
  loja.ouvintes.forEach((f) => f());
}

function abrirLoja<T extends { id: string }, R>(
  chave: string,
  client: ClienteNuvem,
  fazendaId: string,
  table: string,
  mapper: Mapper<T, R>,
): Loja {
  const existente = lojas.get(chave);
  if (existente) return existente;
  const loja: Loja = {
    items: LOJA_VAZIA,
    ouvintes: new Set(),
    lendo: false,
    lidoEm: 0,
    alteradoEm: 0,
    estado: "carregando",
    falhas: 0,
    reler: () => {},
    fechar: () => {},
  };
  // Conexão fraca no campo: tenta de novo sozinho (3 s, 6 s, 12 s… até 30 s) enquanto há tela aberta.
  const falhou = (error: unknown) => {
    loja.lendo = false;
    if (lojas.get(chave) !== loja) return;
    console.error(`[${table}]`, error);
    loja.falhas += 1;
    if (!loja.lidoEm && loja.estado !== "erro") {
      loja.estado = "erro";
      avisar(loja);
    }
    clearTimeout(loja.novaTentativa);
    loja.novaTentativa = setTimeout(
      () => {
        if (loja.ouvintes.size && lojas.get(chave) === loja) ler();
      },
      Math.min(30_000, 3_000 * 2 ** (loja.falhas - 1)),
    );
  };
  const ler = () => {
    if (loja.lendo) return;
    loja.lendo = true;
    clearTimeout(loja.novaTentativa);
    const inicio = Date.now();
    client
      .from(table)
      .select("*")
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (error) {
          falhou(error);
          return;
        }
        loja.lendo = false;
        if (lojas.get(chave) !== loja) return;
        // Uma gravação feita durante a leitura pode não estar no resultado: lê de novo.
        if (loja.alteradoEm >= inicio) {
          setTimeout(ler, 1500);
          return;
        }
        loja.items = (data || []).map((r) => mapper.fromRow(r as R));
        loja.lidoEm = Date.now();
        loja.estado = "pronto";
        loja.falhas = 0;
        avisar(loja);
      }, falhou);
  };
  const trocar = (next: T[]) => {
    loja.items = next;
    avisar(loja);
  };
  const ch = client
    .channel(`rt:${table}:${fazendaId}:${Math.random().toString(36).slice(2, 8)}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table, filter: `fazenda_id=eq.${fazendaId}` },
      (payload) => {
        const prev = loja.items as T[];
        if (payload.eventType === "DELETE") {
          const id = (payload.old as { id?: string }).id;
          if (prev.some((p) => p.id === id)) trocar(prev.filter((p) => p.id !== id));
          return;
        }
        if (payload.eventType !== "INSERT" && payload.eventType !== "UPDATE") return;
        const it = mapper.fromRow(payload.new as unknown as R);
        if (!prev.some((p) => p.id === it.id)) trocar([it, ...prev]);
        else if (payload.eventType === "UPDATE") trocar(prev.map((p) => (p.id === it.id ? it : p)));
      },
    )
    .subscribe();

  // Linhas gravadas fora deste hook (ex.: fila de lançamentos) entram sem nova sincronização.
  const onRow = (e: Event) => {
    const d = (e as CustomEvent<{ table: string; row: unknown }>).detail;
    if (d?.table !== table || !d.row) return;
    const it = mapper.fromRow(d.row as R);
    const prev = loja.items as T[];
    trocar(
      prev.some((p) => p.id === it.id) ? prev.map((p) => (p.id === it.id ? it : p)) : [it, ...prev],
    );
  };
  window.addEventListener("cloud-row", onRow);

  loja.reler = ler;
  loja.fechar = () => {
    clearTimeout(loja.novaTentativa);
    void client.removeChannel(ch);
    window.removeEventListener("cloud-row", onRow);
  };
  lojas.set(chave, loja);
  ler();
  return loja;
}

function agendarFechamento(chave: string, loja: Loja) {
  clearTimeout(loja.timer);
  loja.timer = setTimeout(() => {
    if (loja.ouvintes.size || lojas.get(chave) !== loja) return;
    loja.fechar();
    lojas.delete(chave);
  }, SOBREVIDA_MS);
}

if (typeof window !== "undefined" && typeof document !== "undefined") {
  const relerAbertas = () =>
    lojas.forEach((l) => {
      if (l.ouvintes.size) l.reler();
    });
  let ocultoDesde = 0;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      ocultoDesde = Date.now();
      return;
    }
    if (ocultoDesde && Date.now() - ocultoDesde > 30_000) relerAbertas();
  });
  window.addEventListener("online", relerAbertas);
}

// ====== hook genérico ======
function useCloud<T extends { id: string }, R>(table: string, mapper: Mapper<T, R>) {
  const { client, fazendaId, codigo, operador } = useFazenda();
  const chave = fazendaId && codigo ? `${fazendaId}|${codigo}|${table}` : null;

  const assinar = useCallback(
    (ouvinte: () => void) => {
      if (!chave || !fazendaId) return () => {};
      const loja = abrirLoja(chave, client, fazendaId, table, mapper);
      clearTimeout(loja.timer);
      if (!loja.ouvintes.size && loja.lidoEm && Date.now() - loja.lidoEm > RELER_APOS_MS) {
        loja.reler();
      }
      loja.ouvintes.add(ouvinte);
      return () => {
        loja.ouvintes.delete(ouvinte);
        if (!loja.ouvintes.size) agendarFechamento(chave, loja);
      };
    },
    [chave, client, fazendaId, table, mapper],
  );
  const items = useSyncExternalStore(
    assinar,
    () => ((chave ? lojas.get(chave)?.items : undefined) ?? LOJA_VAZIA) as T[],
    () => LOJA_VAZIA as T[],
  );
  const estado = useSyncExternalStore<EstadoCarga>(
    assinar,
    () => (chave ? lojas.get(chave)?.estado : undefined) ?? "carregando",
    () => "carregando",
  );

  // setter compatível com [items, setItems]: aplica na hora, faz diff e sincroniza uma vez.
  const setItems = useCallback(
    (v: T[] | ((prev: T[]) => T[])) => {
      if (!chave || !fazendaId) return;
      const loja = abrirLoja(chave, client, fazendaId, table, mapper);
      if (!loja.ouvintes.size) agendarFechamento(chave, loja);
      const prev = loja.items as T[];
      const next = typeof v === "function" ? (v as (prev: T[]) => T[])(prev) : v;
      if (next === prev) return;
      loja.items = next;
      loja.alteradoEm = Date.now();
      avisar(loja);

      const falhou = (acao: string, error: unknown) => {
        console.error(`[${table}] ${acao}`, error);
        toast.error("Não foi possível salvar na nuvem. Confira a conexão e tente de novo.", {
          id: `falha-salvar-${table}`,
        });
        // Volta a mostrar o que está salvo de fato.
        loja.reler();
      };
      const prevMap = new Map<string, T>(prev.map((p) => [p.id, p]));
      const nextMap = new Map<string, T>(next.map((p) => [p.id, p]));

      // adicionados / atualizados
      nextMap.forEach((item, id) => {
        if (!prevMap.has(id)) {
          const row = { ...mapper.toRow(item), fazenda_id: fazendaId, autor: operador || null };
          client
            .from(table)
            .insert(row)
            .then(({ error }) => {
              if (error) falhou("insert", error);
            });
        } else if (JSON.stringify(prevMap.get(id)) !== JSON.stringify(item)) {
          const row = mapper.toRow(item);
          delete row.id;
          client
            .from(table)
            .update(row)
            .eq("id", id)
            .then(({ error }) => {
              if (error) falhou("update", error);
            });
        }
      });
      // removidos
      prevMap.forEach((_v, id) => {
        if (!nextMap.has(id)) {
          client
            .from(table)
            .delete()
            .eq("id", id)
            .then(({ error }) => {
              if (error) falhou("delete", error);
            });
        }
      });
    },
    [chave, client, fazendaId, table, operador, mapper],
  );

  return [items, setItems, estado] as const;
}

// ====== hooks usados pelo app ======
export const useLotes = () => useCloud("lotes", loteMap);
export const useMedidores = () => useCloud("medidores", medidorMap);
export const useAnimais = () => useCloud("animais", animalMap);
export const usePastos = () => useCloud("pastos", pastoMap);
export const useDiario = () => useCloud("diario", diarioMap);
export const useTarefas = () => useCloud("tarefas", tarefaMap);
export const useEstoque = () => useCloud("estoque", estoqueMap);
export const useFinanceiro = () => useCloud("financeiro", finMap);
export const useMaquinas = () => useCloud("maquinas", maquinaMap);
export const useChuvas = () => useCloud("chuvas", chuvaMap);
export const useMonitoramentos = () => useCloud("monitoramentos", monitMap);
export const useCompras = () => useCloud("compras", compraMap);

const plantioMap: Mapper<Plantio, Tables<"plantios">> = {
  toRow: (p) => ({
    id: p.id,
    cultura: p.cultura,
    variedade: p.variedade ?? null,
    area_ha: p.areaHa,
    quantidade_sementes: p.quantidadeSementes ?? null,
    unidade_sementes: p.unidadeSementes ?? null,
    tipo_solo: p.tipoSolo ?? null,
    local: p.local ?? null,
    data_plantio: p.dataPlantio,
    previsao_colheita: p.previsaoColheita ?? null,
    data_colheita: p.dataColheita ?? null,
    produtividade_kg: p.produtividadeKg ?? null,
    preco_kg: p.precoKg ?? null,
    status: p.status,
    tratos: p.tratos,
    observacoes: p.observacoes ?? null,
  }),
  fromRow: (r) => ({
    id: r.id,
    cultura: r.cultura,
    variedade: r.variedade ?? undefined,
    areaHa: Number(r.area_ha),
    quantidadeSementes: r.quantidade_sementes ?? undefined,
    unidadeSementes: r.unidade_sementes ?? undefined,
    tipoSolo: r.tipo_solo ?? undefined,
    local: r.local ?? undefined,
    dataPlantio: r.data_plantio,
    previsaoColheita: r.previsao_colheita ?? undefined,
    dataColheita: r.data_colheita ?? undefined,
    produtividadeKg: r.produtividade_kg ?? undefined,
    precoKg: r.preco_kg ?? undefined,
    status: r.status as unknown as Plantio["status"],
    tratos: (r.tratos ?? []) as unknown as Plantio["tratos"],
    observacoes: r.observacoes ?? undefined,
  }),
};
export const usePlantios = () => useCloud("plantios", plantioMap);

// Mantido para compatibilidade do botão de Backup (agora apaga local apenas).
export const STORAGE_KEYS = [
  "agro:lotes",
  "agro:medidores",
  "agro:animais",
  "agro:pastos",
  "agro:diario",
  "agro:tarefas",
  "agro:estoque",
  "agro:financeiro",
];
