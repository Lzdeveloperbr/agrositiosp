import type jsPDF from "jspdf";

// As fontes padrão do jsPDF (Helvetica, Times, Courier) só imprimem o conjunto WinAnsi
// (Latin-1 e alguns sinais como "—", "…" e "•"). Fora dele o caractere sai trocado no papel:
// "★" vira "&" e "−" vira aspas. Por isso todo texto passa por aqui antes de ir para o PDF.

const TROCAS: Record<string, string> = {
  "\u2212": "-", // sinal de menos
  "\u2264": "<=",
  "\u2265": ">=",
  "\u2248": "~",
  "\u2260": "<>",
  "\u2192": "->",
  "\u2190": "<-",
  "\u2191": "^",
  "\u2193": "v",
  "\u2713": "OK",
  "\u2714": "OK",
  "\u2717": "X",
  "\u2718": "X",
  "\u25CB": "-",
  "\u25CF": "\u2022",
  "\u2605": "*",
  "\u2606": "*",
  "\u2009": " ",
  "\u202F": " ",
  "\u00A0": " ",
};

/** Sinais WinAnsi fora do Latin-1 que o jsPDF imprime corretamente. */
const WIN_ANSI_EXTRA = new Set([
  0x152, 0x153, 0x160, 0x161, 0x178, 0x17d, 0x17e, 0x192, 0x2c6, 0x2dc, 0x2013, 0x2014, 0x2018,
  0x2019, 0x201a, 0x201c, 0x201d, 0x201e, 0x2020, 0x2021, 0x2022, 0x2026, 0x2030, 0x2039, 0x203a,
  0x20ac, 0x2122,
]);

/** Troca o que a fonte do PDF não imprime por um equivalente legível; emojis são removidos. */
export function textoPdf(texto: string): string {
  let saida = "";
  let removeu = false;
  for (const ch of texto) {
    const troca = TROCAS[ch];
    if (troca !== undefined) {
      saida += troca;
      continue;
    }
    const cp = ch.codePointAt(0) ?? 0;
    if (cp < 0x80 || (cp >= 0xa0 && cp <= 0xff) || WIN_ANSI_EXTRA.has(cp)) saida += ch;
    else removeu = true;
  }
  if (!removeu) return saida;
  // "⚠️ Atenção" vira "Atenção", sem o espaço que sobrava do emoji.
  const limpo = saida.replace(/ {2,}/g, " ");
  return /^\s/.test(texto) ? limpo : limpo.trimStart();
}

type Escrever = (texto: unknown, ...resto: unknown[]) => jsPDF;

/** Faz todo texto escrito no documento (inclusive pelas tabelas do autoTable) passar por textoPdf. */
export function protegerTextoPdf<T extends jsPDF>(doc: T): T {
  const alvo = doc as unknown as { text: Escrever };
  const escrever = alvo.text.bind(doc) as Escrever;
  const limpar = (t: unknown) => (typeof t === "string" ? textoPdf(t) : t);
  alvo.text = (texto, ...resto) =>
    escrever(Array.isArray(texto) ? texto.map(limpar) : limpar(texto), ...resto);
  return doc;
}
