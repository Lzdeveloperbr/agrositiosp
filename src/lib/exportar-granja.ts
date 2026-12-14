import type { SupabaseClient } from "@supabase/supabase-js";
import { hojeISO } from "@/lib/data";

/**
 * Tabelas com dados da granja exportadas no backup (todas com fazenda_id, exceto
 * configurações de integrações, que podem guardar credenciais).
 */
export const TABELAS_GRANJA = [
  "lotes",
  "lote_medicoes",
  "entregas_racao",
  "documentos_racao",
  "granjas_racao",
  "silo_config",
  "silo_pesagens",
  "diario",
  "tarefas",
  "estoque",
  "financeiro",
  "orcamento_metas",
  "compras",
  "cotacoes",
  "fornecedores",
  "funcionarios",
  "pontos",
  "prioridades",
  "sanidade_registros",
  "mensagens",
  "chuvas",
  "monitoramentos",
  "maquinas",
  "medidores",
  "planilhas",
  "importacoes_ia",
  "onedrive_arquivos",
  "gdrive_arquivos",
  "assinaturas",
  "animais",
  "pastos",
  "plantios",
  "engorda_lotes",
  "engorda_animais",
  "engorda_pesagens",
  "leite_animais",
  "leite_eventos",
  "leite_lactacoes",
  "leite_producao",
] as const;

/** Lê todas as tabelas da granja (pelo RLS do código) e baixa um arquivo JSON. */
export async function baixarCopiaGranja(
  // Cliente sem tipos de tabela: a lista acima inclui tabelas legadas.
  client: SupabaseClient,
  granja: { id: string; nome: string | null; codigo: string | null },
) {
  const dump: Record<string, unknown> = {
    _exportadoEm: new Date().toISOString(),
    fazenda: granja,
  };
  for (const t of TABELAS_GRANJA) {
    const { data, error } = await client.from(t).select("*");
    dump[t] = error ? { erro: "não exportado" } : (data ?? []);
  }
  const blob = new Blob([JSON.stringify(dump, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `aviario-pro-${granja.codigo ?? "granja"}-${hojeISO()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
