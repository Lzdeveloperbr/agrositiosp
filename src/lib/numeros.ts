// Números no formato brasileiro para telas, gráficos e campos digitados.

/** Número no formato brasileiro, com até 2 casas: 12.000 e 1,35 (textos e eixos de gráfico). */
export function numBR(v: unknown): string {
  const n = Number(v);
  if (!Number.isFinite(n)) return String(v ?? "");
  return n.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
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

/** Número com casas decimais fixas no formato brasileiro: 1,65 e 3.200. */
export function decBR(v: number, casas = 1): string {
  return v.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
}

/** Percentual no formato brasileiro: 0,78%. */
export function pctBR(v: number, casas = 1): string {
  return `${decBR(v, casas)}%`;
}
