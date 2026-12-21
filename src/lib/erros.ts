/**
 * Mensagem de erro para mostrar na tela: em português e sem jargão técnico.
 * Junta num lugar só a falta de sinal, as exceções das funções da granja no banco
 * ("nome_invalido", "codigo_igual"…), os códigos do Postgres/PostgREST e as respostas do
 * servidor no formato {"message": "..."}. Mensagens já escritas para a pessoa passam como estão.
 */
const SEM_CONEXAO = "Sem conexão com a internet. Tente de novo quando o sinal voltar.";
const DEMOROU = "A conexão demorou demais. Tente de novo.";

/** Exceções levantadas pelas funções da granja nas migrações (RAISE EXCEPTION '...'). */
const DO_BANCO: Record<string, string> = {
  nome_invalido: "O nome da granja precisa ter de 2 a 120 letras.",
  codigo_invalido: "Código inválido. Gere um novo código no aplicativo.",
  codigo_igual: "O novo código é igual ao atual. Gere outro código.",
  nome_nao_confere: "O nome digitado não confere com o nome da granja.",
  confirmacao_invalida: "A confirmação não confere. Digite o nome exato da granja.",
  granja_nao_encontrada: "Granja não encontrada. Confira o código.",
  exclusao_bloqueada: "A exclusão ficou bloqueada: ainda há dados ligados à granja.",
};

/** Códigos de erro do Postgres e do PostgREST que podem chegar a quem usa o app. */
const POR_CODIGO: Record<string, string> = {
  "42501": "Sem permissão para salvar nesta granja. Entre de novo com o código da granja.",
  "23505": "Esse registro já existe.",
  "23514": "Algum valor está fora do permitido. Confira os campos.",
  "22P02": "Algum valor está num formato inválido. Confira os campos.",
  "22001": "Algum texto ficou longo demais. Encurte e tente de novo.",
  PGRST116: "Registro não encontrado. Ele pode ter sido apagado em outro aparelho.",
};

function partes(erro: unknown): { texto: string; codigo?: string; nome?: string } {
  if (erro === null || erro === undefined) return { texto: "" };
  if (typeof erro === "string") return { texto: erro };
  if (typeof erro === "object") {
    const o = erro as { message?: unknown; code?: unknown; name?: unknown };
    return {
      texto: typeof o.message === "string" ? o.message : "",
      codigo: typeof o.code === "string" ? o.code : undefined,
      nome: typeof o.name === "string" ? o.name : undefined,
    };
  }
  return { texto: String(erro) };
}

export function mensagemDeErro(
  erro: unknown,
  padrao = "Não foi possível concluir. Tente de novo.",
): string {
  const { codigo, nome } = partes(erro);
  let texto = partes(erro).texto.trim();
  // Resposta de erro do servidor repassada como texto: {"message": "..."}.
  if (texto.startsWith("{")) {
    try {
      const j = JSON.parse(texto) as { message?: unknown; error?: unknown };
      const m =
        typeof j.message === "string" ? j.message : typeof j.error === "string" ? j.error : "";
      if (m.trim()) texto = m.trim();
    } catch {
      /* não era JSON: segue com o texto */
    }
  }
  if (nome === "AbortError" || nome === "TimeoutError") return DEMOROU;
  if (
    /failed to fetch|networkerror|network request failed|load failed|fetch failed|err_internet_disconnected|err_network|network error/i.test(
      texto,
    )
  )
    return SEM_CONEXAO;
  if (/timed? ?out|tempo esgotado/i.test(texto)) return DEMOROU;
  const chave = /^([a-z_]+)(?::|$)/.exec(texto)?.[1];
  if (chave && DO_BANCO[chave]) return DO_BANCO[chave];
  if (codigo && POR_CODIGO[codigo]) return POR_CODIGO[codigo];
  if (/row-level security|permission denied/i.test(texto)) return POR_CODIGO["42501"];
  if (/duplicate key/i.test(texto)) return POR_CODIGO["23505"];
  return texto || padrao;
}
