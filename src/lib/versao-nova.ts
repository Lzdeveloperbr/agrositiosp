/**
 * Depois de cada publicação, os arquivos da versão anterior deixam de existir no servidor.
 * Quem estava com o app aberto (ou com o atalho na tela inicial) só percebe ao abrir uma tela
 * que ainda não tinha sido carregada: o navegador não acha o pedaço antigo e a tela falha.
 * Nesse caso basta recarregar a página uma vez para buscar a versão publicada.
 */
const CHAVE = "aviario:recarregou-versao";
/** Se a recarga já foi tentada há menos que isso, não tenta de novo (evita recarregar em laço). */
const INTERVALO_MS = 30_000;

const ERRO_DE_VERSAO =
  /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Unable to preload CSS|Loading (CSS )?chunk [\w-]+ failed|ChunkLoadError|Expected a JavaScript(-or-Wasm)? module script/i;

/** O erro veio de um arquivo do app que não existe mais (versão antiga aberta no aparelho)? */
export function erroDeVersaoAntiga(erro: unknown): boolean {
  if (!erro) return false;
  const texto = erro instanceof Error ? `${erro.name}: ${erro.message}` : String(erro);
  return ERRO_DE_VERSAO.test(texto);
}

type Armazenamento = Pick<Storage, "getItem" | "setItem">;

/**
 * Recarrega a página para abrir a versão publicada, no máximo uma vez a cada 30 s.
 * Devolve true quando a recarga foi pedida; false quando já tinha sido tentada há pouco
 * (ou não há como registrar a tentativa), para a tela mostrar o botão em vez de repetir.
 */
export function recarregarParaVersaoNova(
  agora = Date.now(),
  armazenamento: Armazenamento | undefined = typeof window !== "undefined"
    ? window.sessionStorage
    : undefined,
  recarregar: () => void = () => window.location.reload(),
): boolean {
  if (!armazenamento) return false;
  try {
    const ultima = Number(armazenamento.getItem(CHAVE) ?? 0);
    if (Number.isFinite(ultima) && agora - ultima >= 0 && agora - ultima < INTERVALO_MS)
      return false;
    armazenamento.setItem(CHAVE, String(agora));
  } catch {
    return false;
  }
  recarregar();
  return true;
}
