import { useEffect, useState } from "react";
import { useFazenda } from "@/lib/cloud/fazenda";
import type { ClienteNuvem } from "@/lib/cloud/client";
import type { MedicaoRelatorio } from "@/lib/relatorio-lote";
import type { EstadoCarga } from "@/lib/state";

type LinhaMedicao = {
  data: string;
  consumo_racao_kg: number | string | null;
  uniformidade_pct: number | string | null;
};

const numOuNulo = (v: number | string | null) => (v === null ? null : Number(v));

/** Ração e uniformidade lançadas no dia (lote_medicoes) do lote; null quando não deu para ler. */
export async function lerMedicoesRelatorio(
  client: ClienteNuvem,
  loteId: string,
  signal: AbortSignal,
): Promise<MedicaoRelatorio[] | null> {
  try {
    const { data, error } = await client
      .from("lote_medicoes")
      .select("data,consumo_racao_kg,uniformidade_pct")
      .eq("lote_id", loteId)
      .order("data")
      .abortSignal(signal);
    if (error) return null;
    return ((data ?? []) as LinhaMedicao[]).map((m) => ({
      data: m.data,
      consumo_racao_kg: numOuNulo(m.consumo_racao_kg),
      uniformidade_pct: numOuNulo(m.uniformidade_pct),
    }));
  } catch {
    return null;
  }
}

/**
 * As mesmas medições do relatório do lote para as telas. Sem conexão o estado fica "erro" e as
 * contas seguem só com o diário do lote, como no PDF.
 */
export function useMedicoesRelatorio(loteId: string | null): {
  medicoes: MedicaoRelatorio[] | null;
  estado: EstadoCarga;
} {
  const { client } = useFazenda();
  const [lido, setLido] = useState<{
    loteId: string;
    medicoes: MedicaoRelatorio[] | null;
  } | null>(null);
  useEffect(() => {
    if (!loteId) return;
    let ativo = true;
    const controle = new AbortController();
    const limite = setTimeout(() => controle.abort(), 10000);
    void lerMedicoesRelatorio(client, loteId, controle.signal).then((medicoes) => {
      if (ativo) setLido({ loteId, medicoes });
    });
    return () => {
      ativo = false;
      clearTimeout(limite);
      controle.abort();
    };
  }, [client, loteId]);
  // Até a leitura do lote escolhido voltar, vale "carregando" (não mostra as do lote anterior).
  if (!lido || lido.loteId !== loteId) return { medicoes: null, estado: "carregando" };
  return { medicoes: lido.medicoes, estado: lido.medicoes ? "pronto" : "erro" };
}
