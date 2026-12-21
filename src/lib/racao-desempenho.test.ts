import { afterEach, describe, expect, it, vi } from "vitest";
import {
  calcularFases,
  CORTES_PADRAO,
  diagnosticarDesempenho,
  lerCortes,
  programaRacaoDoLote,
  salvarCortes,
} from "./racao-desempenho";
import type { SiloCalc } from "./silo";
import type { Lote } from "./types";

// Consumo sintético: 1.000 kg por dia, uniforme.
const porDia = 1000;
const integrar = (t0: Date, t1: Date) =>
  Math.max(0, ((t1.getTime() - t0.getTime()) / 86400000) * porDia);

describe("fases de ração", () => {
  const base = {
    alojamento: "2026-11-01",
    abateDias: 42,
    cortes: CORTES_PADRAO,
    tRuptura: null as Date | null,
    integrarConsumo: integrar,
  };

  it("identifies current phase, next change and remaining kg", () => {
    const r = calcularFases({ ...base, agora: new Date(2026, 10, 19, 0, 0), estoqueAtualKg: 5000 }); // D18
    expect(r.atual?.nome).toBe("Inicial");
    expect(r.proxima?.nome).toBe("Crescimento");
    expect(r.diasParaTroca).toBe(4); // termina no fim do D21
    expect(r.atual?.kgRestante).toBeCloseTo(4000);
    expect(r.sobraFaseAtualKg).toBeCloseTo(1000);
    expect(r.fases.map((f) => f.status)).toEqual(["concluida", "atual", "futura", "futura"]);
    expect(r.fases.at(-1)?.fimDia).toBe(42);
    expect(r.restanteLoteKg).toBeCloseTo(25000);
    expect(r.aComprarKg).toBeCloseTo(20000);
  });

  it("next load uses the phase active when the silo runs out", () => {
    const r = calcularFases({
      ...base,
      agora: new Date(2026, 10, 19),
      estoqueAtualKg: 5000,
      tRuptura: new Date(2026, 10, 24, 12),
    });
    expect(r.faseProximaCarga?.nome).toBe("Crescimento");
  });

  it("drops phases after slaughter age", () => {
    const r = calcularFases({
      ...base,
      abateDias: 30,
      agora: new Date(2026, 10, 3),
      estoqueAtualKg: 0,
    });
    expect(r.fases.map((f) => f.nome)).toEqual(["Pré-inicial", "Inicial", "Crescimento"]);
    expect(r.fases.at(-1)?.fimDia).toBe(30);
  });
});

describe("diagnóstico de conversão", () => {
  const base = {
    difPesoPct: 0,
    consumoMedido: true,
    difConsumoPct: 0,
    caEstimada: 1.5,
    caRef: 1.5,
    gpd7: 90,
    gpdRef: 90,
    mortalidadePct: 2,
    mortalidadeRefPct: 2.5,
    kgVivoAbate: 60000,
    precoRacaoKg: 2.5,
  };

  it("separates low intake from poor conversion only when intake is measured", () => {
    expect(
      diagnosticarDesempenho({ ...base, difPesoPct: -8, difConsumoPct: -9 }).causas[0].id,
    ).toBe("baixo-consumo");
    expect(diagnosticarDesempenho({ ...base, difPesoPct: -8, difConsumoPct: 2 }).causas[0].id).toBe(
      "ma-conversao",
    );
    const est = diagnosticarDesempenho({
      ...base,
      difPesoPct: -8,
      difConsumoPct: 2,
      consumoMedido: false,
    });
    expect(est.causas[0].id).toBe("peso-baixo");
    expect(est.deltaCA).toBeNull();
  });

  it("prices each 0.01 of feed conversion", () => {
    const r = diagnosticarDesempenho({ ...base, caEstimada: 1.55 });
    expect(r.kgPorCentesimo).toBe(600);
    expect(r.reaisPorCentesimo).toBe(1500);
    expect(r.custoDesvioCA).toBeCloseTo(7500);
    expect(r.causas[0].id).toBe("ok");
  });
});

describe("programa de ração do lote (ficha do lote e PDF)", () => {
  const lote = (extra: Partial<Lote> = {}): Lote => ({
    id: "l1",
    numero: "15",
    dataEntrada: "2026-11-01",
    quantidadeInicial: 20000,
    integradora: "Integradora Modelo",
    previsaoAbateDias: 42,
    percentualLucro: 0,
    entries: [],
    ...extra,
  });
  // Silo com 5 t e consumo sintético de 1.000 kg por dia.
  const silo = {
    estoqueAtualKg: 5000,
    tRuptura: null,
    integrarConsumo: integrar,
  } as unknown as SiloCalc;

  it("usa os dias de troca do Silo e desconta o estoque estimado do silo", () => {
    const agora = new Date(2026, 10, 19, 10); // D18
    const r = programaRacaoDoLote(lote(), silo, CORTES_PADRAO, agora);
    expect(r.fases.map((f) => [f.nome, f.inicioDia, f.fimDia, f.status])).toEqual([
      ["Pré-inicial", 0, 7, "concluida"],
      ["Inicial", 8, 21, "atual"],
      ["Crescimento", 22, 35, "futura"],
      ["Terminação", 36, 42, "futura"],
    ]);
    const restante = ((new Date(2026, 11, 14).getTime() - agora.getTime()) / 86400000) * porDia;
    expect(r.restanteLoteKg).toBeCloseTo(restante);
    expect(r.aComprarKg).toBeCloseTo(restante - 5000);
  });

  it("sem entregas no silo, estima pelo modelo das aves com o silo vazio", () => {
    const r = programaRacaoDoLote(lote(), null, CORTES_PADRAO, new Date(2026, 10, 19, 10));
    expect(r.fases.every((f) => f.kgTotal > 0)).toBe(true);
    expect(r.aComprarKg).toBeCloseTo(r.restanteLoteKg);
  });

  it("lote encerrado para no último registro, com todas as fases concluídas", () => {
    const encerrado = lote({
      encerrado: true,
      entries: [
        { date: "2026-11-02", mortalidade: 30 },
        { date: "2026-12-10", mortalidade: 4 }, // D39
      ] as Lote["entries"],
    });
    const r = programaRacaoDoLote(encerrado, silo, CORTES_PADRAO, new Date(2027, 0, 20));
    expect(r.fases.at(-1)?.fimDia).toBe(39);
    expect(r.fases.every((f) => f.status === "concluida")).toBe(true);
    expect(r.restanteLoteKg).toBe(0);
    expect(r.aComprarKg).toBe(0);
  });
});

describe("dias de troca guardados no aparelho", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("guarda por lote e completa o que faltar com o padrão", () => {
    const dados = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => dados.get(k) ?? null,
      setItem: (k: string, v: string) => void dados.set(k, v),
    });
    expect(lerCortes("l1")).toEqual(CORTES_PADRAO);
    salvarCortes("l1", { pre: 10, ini: 22, cre: 34 });
    expect(lerCortes("l1")).toEqual({ pre: 10, ini: 22, cre: 34 });
    expect(lerCortes("l2")).toEqual(CORTES_PADRAO);
    dados.set("racao-fases:l3", JSON.stringify({ pre: 9 }));
    expect(lerCortes("l3")).toEqual({ ...CORTES_PADRAO, pre: 9 });
    dados.set("racao-fases:l4", "{quebrado");
    expect(lerCortes("l4")).toEqual(CORTES_PADRAO);
  });

  it("sem armazenamento no aparelho, usa o padrão sem quebrar a tela", () => {
    vi.stubGlobal("localStorage", undefined);
    expect(lerCortes("l1")).toEqual(CORTES_PADRAO);
    expect(() => salvarCortes("l1", CORTES_PADRAO)).not.toThrow();
  });
});
