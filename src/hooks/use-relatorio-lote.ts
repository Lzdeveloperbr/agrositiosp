import { useCallback, useState } from "react";
import { toast } from "sonner";
import { useFazenda } from "@/lib/cloud/fazenda";
import { gerarRelatorioLote } from "@/lib/pdf";
import type { Lote } from "@/lib/types";
import { lerMedicoesRelatorio } from "./use-medicoes-relatorio";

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
        // Sem conexão, segue só com o diário do lote.
        const medicoes = await lerMedicoesRelatorio(client, lote.id, controle.signal);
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
