import { addDias, diffDias, parseData } from "@/lib/data";
import { calcularResumoLote } from "@/lib/granja";
import type { Lote } from "@/lib/types";

/**
 * Compara o lote ativo com os lotes encerrados da própria granja na MESMA idade.
 * Usa só registros reais: baixas acumuladas até a idade e pesagens feitas a até
 * `janela` dias dela. Lotes sem registro suficiente ficam de fora (nada é estimado).
 */
export function benchmarkMesmaIdade(lotes: Lote[], ativo: Lote, idade: number, janela = 2) {
  const anteriores = lotes.filter(
    (l) => l.id !== ativo.id && l.encerrado && l.dataEntrada < ativo.dataEntrada,
  );
  const mort: number[] = [];
  const pesos: { lote: string; idade: number; pesoG: number }[] = [];
  for (const l of anteriores) {
    const ultima = [...(l.entries ?? [])].sort((a, b) => b.date.localeCompare(a.date))[0];
    if (!ultima || diffDias(l.dataEntrada, ultima.date) < idade) continue; // não chegou a essa idade com registros
    const dia = parseData(addDias(l.dataEntrada, idade));
    if (!dia) continue;
    dia.setHours(12);
    const r = calcularResumoLote(l, undefined, undefined, dia);
    mort.push(r.mortalidadePct);
    const p = (l.entries ?? [])
      .filter((e) => Number(e.pesoMedioG) > 0)
      .map((e) => ({ idade: diffDias(l.dataEntrada, e.date), pesoG: Number(e.pesoMedioG) }))
      .filter((e) => Math.abs(e.idade - idade) <= janela)
      .sort((a, b) => Math.abs(a.idade - idade) - Math.abs(b.idade - idade))[0];
    if (p) pesos.push({ lote: l.numero, ...p });
  }
  const media = (v: number[]) => (v.length ? v.reduce((s, x) => s + x, 0) / v.length : null);
  return {
    lotesComparados: mort.length,
    mortalidadeMediaPct: media(mort),
    melhorMortalidadePct: mort.length ? Math.min(...mort) : null,
    lotesComPeso: pesos.length,
    pesoMedioG: media(pesos.map((p) => p.pesoG)),
    melhorPesoG: pesos.length ? Math.max(...pesos.map((p) => p.pesoG)) : null,
  };
}
