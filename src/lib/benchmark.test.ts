import { describe, expect, it } from "vitest";
import { benchmarkMesmaIdade } from "./benchmark";
import { addDias } from "./data";
import type { Lote } from "./types";

const lote = (
  id: string,
  entrada: string,
  dias: number,
  mortDia: number,
  pesagens: Record<number, number>,
  encerrado = true,
): Lote => ({
  id,
  numero: id,
  dataEntrada: entrada,
  quantidadeInicial: 10000,
  integradora: "",
  previsaoAbateDias: 42,
  percentualLucro: 0,
  encerrado,
  entries: Array.from({ length: dias }, (_, i) => ({
    date: addDias(entrada, i + 1),
    mortalidade: mortDia,
    ...(pesagens[i + 1] ? { pesoMedioG: pesagens[i + 1] } : {}),
  })),
});

describe("benchmark na mesma idade", () => {
  const ativo = lote("A", "2026-11-01", 21, 2, { 21: 1000 }, false);
  it("compares only closed earlier lots that reached the age, with real weighings near it", () => {
    const r = benchmarkMesmaIdade(
      [
        ativo,
        lote("1", "2026-06-01", 42, 3, { 20: 950 }), // 21 dias × 3 = 63 → 0,63%
        lote("2", "2026-08-01", 42, 5, { 28: 1500 }), // pesagem longe da idade: só mortalidade
        lote("3", "2026-09-01", 15, 1, {}), // não chegou ao D21: fora
        lote("4", "2026-12-01", 42, 1, { 21: 2000 }), // posterior ao ativo: fora
      ],
      ativo,
      21,
    );
    expect(r.lotesComparados).toBe(2);
    expect(r.mortalidadeMediaPct).toBeCloseTo((0.63 + 1.05) / 2);
    expect(r.lotesComPeso).toBe(1);
    expect(r.pesoMedioG).toBe(950);
  });
  it("returns empty stats without history", () => {
    expect(benchmarkMesmaIdade([ativo], ativo, 21)).toMatchObject({
      lotesComparados: 0,
      mortalidadeMediaPct: null,
      pesoMedioG: null,
    });
  });
});
