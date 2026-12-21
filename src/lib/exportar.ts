import { hojeISO } from "@/lib/data";

/**
 * Arredonda um valor para a planilha. Passe números (nunca o texto de toFixed): o Excel em
 * português lê "1.650" como mil seiscentos e cinquenta, e o CSV já escreve a vírgula decimal.
 */
export function arredondar(v: number, casas: number): number {
  return Number.isFinite(v) ? Number(v.toFixed(casas)) : 0;
}

/** Número com vírgula decimal e sem ruído de ponto flutuante (0,1 + 0,2 → 0,3). */
function celulaNumero(v: number): string {
  return Number.isFinite(v) ? String(Number(v.toFixed(6))).replace(".", ",") : "";
}

// Exportação de dados em CSV/Excel (abre direto no Excel com separador ";").
export function toCSV(rows: Record<string, unknown>[], headers?: string[]): string {
  if (!rows.length) return "";
  const cols = headers ?? Object.keys(rows[0]!);
  const esc = (v: unknown) => {
    if (v == null) return "";
    if (typeof v === "number") return celulaNumero(v);
    // Texto digitado que começa como fórmula (=, +, -, @) não vira fórmula ao abrir no Excel.
    const texto = String(v);
    const s = /^[=+\-@\t\r]/.test(texto) ? `'${texto}` : texto;
    return /[";\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.join(";"), ...rows.map((r) => cols.map((c) => esc(r[c])).join(";"))].join("\r\n");
}

export function baixarCSV(nome: string, rows: Record<string, unknown>[], headers?: string[]) {
  const csv = toCSV(rows, headers);
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${nome}-${hojeISO()}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function baixarJSON(nome: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${nome}-${hojeISO()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
