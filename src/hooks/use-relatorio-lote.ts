import { useCallback, useState } from "react";
import { toast } from "sonner";
import { useFazenda } from "@/lib/cloud/fazenda";
import { gerarRelatorioLote } from "@/lib/pdf";
import type { MedicaoRelatorio } from "@/lib/relatorio-lote";
import type { Lote } from "@/lib/types";

type LinhaMedicao = {
  data: string;
  consumo_racao_kg: number | string | null;
  uniformidade_pct: number | string | null;
};

const numOuNulo = (v: number | string | null) => (v === null ? null : Number(v));

/**
 * Gera o relatório técnico do lote com a ração e a uniformidade lançadas no dia (lote_medicoes).
 * Sem conexão o PDF sai assim mesmo, só com o diário, e o relatório avisa que a ração foi estimada.
 */
export function useRelatorioLote() {
  const { client } = useFazenda();
  const [gerando, setGerando] = useState<string | null>(null);

  const gerar = useCallback(
    async (lote: Lote) => {
      setGerando(lote.id);
      const controle = new AbortController();
      const limite = setTimeout(() => controle.abort(), 10000);
      try {
        let medicoes: MedicaoRelatorio[] | null = null;
        try {
          const { data, error } = await client
            .from("lote_medicoes")
            .select("data,consumo_racao_kg,uniformidade_pct")
            .eq("lote_id", lote.id)
            .order("data")
            .abortSignal(controle.signal);
          if (!error)
            medicoes = ((data ?? []) as LinhaMedicao[]).map((m) => ({
              data: m.data,
              consumo_racao_kg: numOuNulo(m.consumo_racao_kg),
              uniformidade_pct: numOuNulo(m.uniformidade_pct),
            }));
        } catch {
          /* sem conexão: segue só com o diário do lote */
        }
        if (medicoes === null)
          toast.warning("Sem conexão: o PDF saiu sem a ração e a uniformidade lançadas no dia.");
        gerarRelatorioLote(lote, medicoes);
      } catch {
        toast.error("Não foi possível gerar o PDF do lote.");
      } finally {
        clearTimeout(limite);
        setGerando(null);
      }
    },
    [client],
  );

  return { gerar, gerando };
}
