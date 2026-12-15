import { createClient } from "@supabase/supabase-js";
import { TABELAS_IMPORTAVEIS } from "@/lib/importar-granja.functions";

/**
 * Banco do app antigo (Lovable Cloud). A chave abaixo é a chave PÚBLICA do app (a mesma
 * que já ia dentro do app no celular); ela só enxerga a granja do código informado (RLS).
 */
export const BANCO_ANTIGO = {
  url: "https://fbvmxzrvjnplsreprjim.supabase.co",
  chavePublica:
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZidm14enJ2am5wbHNyZXByamltIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzgwNDIzNTksImV4cCI6MjA5MzYxODM1OX0.V9PiThqa7R_JU5E3DKoFa8RRR_6SsH8F3gn8sINVfy8",
};

/** Esta instalação já é a do Lovable? Então não há de onde trazer. */
export const ehBancoAntigo = () =>
  (import.meta.env.VITE_SUPABASE_URL as string | undefined) === BANCO_ANTIGO.url;

const POR_PAGINA = 1000;

/**
 * Lê a granja inteira do app antigo pelo código e monta a mesma cópia do backup,
 * pronta para importar aqui. Não altera nada no app antigo.
 */
export async function copiarGranjaAntiga(
  codigo: string,
  aoAvancar?: (tabela: string) => void,
): Promise<string> {
  const cod = codigo.trim().toUpperCase();
  const db = createClient(BANCO_ANTIGO.url, BANCO_ANTIGO.chavePublica, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { "x-fazenda-codigo": cod } },
  });
  const { data: granja, error } = await db.rpc("entrar_fazenda", { p_codigo: cod });
  const g = (granja as { id: string; nome: string }[] | null)?.[0];
  if (error || !g) throw new Error("Código não encontrado no app antigo.");

  const copia: Record<string, unknown> = {
    _exportadoEm: new Date().toISOString(),
    fazenda: { id: g.id, nome: g.nome, codigo: cod },
  };
  for (const t of TABELAS_IMPORTAVEIS) {
    aoAvancar?.(t);
    const linhas: unknown[] = [];
    for (let de = 0; ; de += POR_PAGINA) {
      const { data, error: e } = await db
        .from(t)
        .select("*")
        .range(de, de + POR_PAGINA - 1);
      if (e) break; // tabela que não existe no app antigo
      linhas.push(...(data ?? []));
      if (!data || data.length < POR_PAGINA) break;
    }
    copia[t] = linhas;
  }
  return JSON.stringify(copia);
}
