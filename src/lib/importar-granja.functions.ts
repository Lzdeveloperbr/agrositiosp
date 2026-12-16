import { createServerFn } from "@tanstack/react-start";

/**
 * Traz uma granja de outra instalação do Aviário Pro (por exemplo, a antiga no Lovable)
 * a partir da cópia baixada em "Baixar cópia dos dados". Mantém o mesmo código de acesso e
 * os mesmos identificadores, para a equipe continuar entrando com o código de sempre.
 * A assinatura NÃO é importada: ela só vem de pagamento confirmado no servidor.
 */
const MAX_BYTES = 30 * 1024 * 1024;
const LOTE = 500;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Tabelas que a cópia pode trazer (as mesmas do backup, menos a assinatura). */
export const TABELAS_IMPORTAVEIS = [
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
  "onedrive_arquivos",
  "importacoes_ia",
  "gdrive_arquivos",
  "animais",
  "pastos",
  "plantios",
  "engorda_lotes",
  "engorda_animais",
  "engorda_pesagens",
  "leite_animais",
  "leite_lactacoes",
  "leite_eventos",
  "leite_producao",
] as const;

export type CopiaGranja = {
  fazenda: { id: string; nome: string; codigo: string };
  tabelas: Record<string, Record<string, unknown>[]>;
};

/** Lê e confere a cópia: só linhas da própria granja, nas tabelas conhecidas. */
export function lerCopia(texto: string): CopiaGranja {
  let bruto: Record<string, unknown>;
  try {
    bruto = JSON.parse(texto) as Record<string, unknown>;
  } catch {
    throw new Error("Arquivo inválido. Use a cópia baixada no Aviário Pro (arquivo .json).");
  }
  const f = bruto?.["fazenda"] as { id?: unknown; nome?: unknown; codigo?: unknown } | undefined;
  if (
    !f ||
    typeof f.id !== "string" ||
    !UUID.test(f.id) ||
    typeof f.codigo !== "string" ||
    !f.codigo.trim()
  )
    throw new Error("A cópia não tem os dados da granja. Baixe a cópia de novo no app antigo.");
  const fazenda = {
    id: f.id.toLowerCase(),
    nome: typeof f.nome === "string" && f.nome.trim() ? f.nome.trim().slice(0, 120) : "Granja",
    codigo: f.codigo.trim().toUpperCase().slice(0, 80),
  };
  const tabelas: CopiaGranja["tabelas"] = {};
  for (const t of TABELAS_IMPORTAVEIS) {
    const linhas = bruto[t];
    if (!Array.isArray(linhas)) continue;
    tabelas[t] = linhas
      .filter((l): l is Record<string, unknown> => !!l && typeof l === "object")
      .map((l) => ({ ...l, fazenda_id: fazenda.id }));
  }
  return { fazenda, tabelas };
}

export function validarOrigemCopia(
  copia: CopiaGranja,
  origem: { id?: unknown } | null | undefined,
) {
  if (typeof origem?.id !== "string" || origem.id.toLowerCase() !== copia.fazenda.id)
    throw new Error(
      "Esta cópia não foi reconhecida no banco antigo do Aviário Pro. Confira o arquivo e o código da mesma granja.",
    );
}

/** Permite retomar uma importação parcial, sem sobrescrever uma granja diferente. */
export function validarDestinoImportacao(
  copia: CopiaGranja,
  porId: { id?: unknown; codigo_acesso?: unknown } | null | undefined,
  porCodigo: { id?: unknown } | null | undefined,
) {
  if (porId) {
    if (
      porId.id !== copia.fazenda.id ||
      typeof porId.codigo_acesso !== "string" ||
      porId.codigo_acesso.toUpperCase() !== copia.fazenda.codigo
    )
      throw new Error("Já existe uma granja com este ID, mas os dados de acesso não conferem.");
    if (porCodigo && porCodigo.id !== copia.fazenda.id)
      throw new Error("Já existe outra granja com esse código aqui.");
    return false;
  }
  if (porCodigo) throw new Error("Já existe uma granja com esse código aqui.");
  return true;
}

export const importarGranja = createServerFn({ method: "POST" })
  .inputValidator((d: { copia: string }) => {
    if (!d || typeof d.copia !== "string" || !d.copia.length) throw new Error("Escolha o arquivo.");
    if (d.copia.length > MAX_BYTES) throw new Error("Arquivo grande demais (máximo 30 MB).");
    return lerCopia(d.copia);
  })
  .handler(async ({ data }) => {
    // O endpoint usa service_role para importar em lote. Antes de qualquer escrita,
    // prova que o código e o ID pertencem a uma granja real do banco legado conhecido.
    const [{ createClient }, { BANCO_ANTIGO }] = await Promise.all([
      import("@supabase/supabase-js"),
      import("@/lib/granja-antiga.config"),
    ]);
    const legado = createClient(BANCO_ANTIGO.url, BANCO_ANTIGO.chavePublica, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: origem, error: erroOrigem } = await legado.rpc("entrar_fazenda", {
      p_codigo: data.fazenda.codigo,
    });
    if (erroOrigem)
      throw new Error("Não foi possível validar a cópia no app antigo. Tente novamente.");
    validarOrigemCopia(data, origem?.[0] ?? null);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as unknown as {
      from: (t: string) => {
        upsert: (
          linhas: Record<string, unknown>[],
          o: { onConflict: string; ignoreDuplicates: boolean },
        ) => PromiseLike<{ error: { code?: string; message: string } | null }>;
      };
    };

    const [porId, porCodigo] = await Promise.all([
      supabaseAdmin
        .from("fazendas")
        .select("id,codigo_acesso")
        .eq("id", data.fazenda.id)
        .maybeSingle(),
      supabaseAdmin
        .from("fazendas")
        .select("id")
        .eq("codigo_acesso", data.fazenda.codigo)
        .maybeSingle(),
    ]);
    if (porId.error || porCodigo.error)
      throw new Error("Não foi possível conferir se a granja já existe. Tente novamente.");
    const criarFazenda = validarDestinoImportacao(data, porId.data, porCodigo.data);

    if (criarFazenda) {
      const { error: e1 } = await supabaseAdmin.from("fazendas").insert({
        id: data.fazenda.id,
        nome: data.fazenda.nome,
        codigo_acesso: data.fazenda.codigo,
      });
      if (e1) throw new Error("Não foi possível criar a granja. Tente de novo.");
    }

    // Ordem livre: tabela que depende de outra ainda não importada tenta de novo depois.
    let pendentes = Object.keys(data.tabelas).filter((t) => data.tabelas[t].length);
    const importadas: Record<string, number> = {};
    const falhas: Record<string, string> = {};
    for (let volta = 0; volta < 6 && pendentes.length; volta++) {
      const proximas: string[] = [];
      for (const t of pendentes) {
        const linhas = data.tabelas[t];
        let erro: { code?: string; message: string } | null = null;
        for (let i = 0; i < linhas.length && !erro; i += LOTE) {
          ({ error: erro } = await db
            .from(t)
            .upsert(linhas.slice(i, i + LOTE), { onConflict: "id", ignoreDuplicates: true }));
        }
        if (!erro) importadas[t] = linhas.length;
        else if (erro.code === "23503") proximas.push(t);
        else falhas[t] = erro.message.slice(0, 160);
      }
      if (proximas.length === pendentes.length) {
        for (const t of proximas) falhas[t] = "depende de dados que não estão na cópia";
        break;
      }
      pendentes = proximas;
    }
    if (Object.keys(falhas).length) console.error("Importação de granja: falhas", falhas);
    return { codigo: data.fazenda.codigo, nome: data.fazenda.nome, importadas, falhas };
  });
