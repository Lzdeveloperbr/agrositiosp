// Números no formato brasileiro para telas, gráficos e campos digitados.

/** Número no formato brasileiro, com até 2 casas: 12.000 e 1,35 (textos e eixos de gráfico). */
export function numBR(v: unknown): string {
  const n = Number(v);
  if (!Number.isFinite(n)) return String(v ?? "");
  return n.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
}

/** Quantidade com a palavra concordando: "1 dia", "3 dias", "1.200 aves" (zero vai no plural). */
export function qtd(n: number, singular: string, plural: string): string {
  return `${numBR(n)} ${Math.abs(n) === 1 ? singular : plural}`;
}

/** Valor em reais curto para eixos de gráfico: R$ 950, R$ 12 mil, R$ 1,5 mi. */
export function reaisEixo(v: unknown): string {
  const n = Number(v);
  if (!Number.isFinite(n)) return String(v ?? "");
  return n.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    notation: "compact",
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
  });
}

/** Lê um número digitado no formato brasileiro ("2,85", "1.250,5") ou com ponto ("2.85"). */
export function lerDecimal(texto: string): number {
  const t = texto.replace(/\s|R\$/g, "");
  const normal = t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t;
  const n = Number(normal);
  return Number.isFinite(n) ? n : 0;
}

const MILHAR_COM_PONTO = /^\s*-?\d{1,3}(\.\d{3})+\s*$/;

/**
 * Número de um campo digitado; vazio vira null. Com `milhar` (kg, g, litros, aves, reais),
 * "3.250" é lido como três mil duzentos e cinquenta, como se escreve no Brasil; sem ele, o
 * ponto sozinho é decimal ("1.650" de CA continua 1,65).
 */
export function lerCampoNumero(texto: string, milhar = false): number | null {
  if (texto.trim() === "") return null;
  return lerDecimal(milhar && MILHAR_COM_PONTO.test(texto) ? texto.replace(/\./g, "") : texto);
}

/** Texto de um campo para um número: decimal com vírgula e sem separador de milhar. */
export function numeroParaCampo(v: number | null | undefined): string {
  return v === null || v === undefined || !Number.isFinite(v) ? "" : String(v).replace(".", ",");
}

/** Número com casas decimais fixas no formato brasileiro: 1,65 e 3.200. */
export function decBR(v: number, casas = 1): string {
  return v.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
}

/** Percentual no formato brasileiro: 0,78%. */
export function pctBR(v: number, casas = 1): string {
  return `${decBR(v, casas)}%`;
}
