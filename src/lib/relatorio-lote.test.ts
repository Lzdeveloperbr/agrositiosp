import { describe, expect, it } from "vitest";
import { addDias, hojeISO } from "./data";
import { fechamentoLote } from "./fechamentoLote";
import { analisarRelatorioLote, type MedicaoRelatorio } from "./relatorio-lote";
import { refPesoG } from "./silo";
import type { DailyEntry, Lote } from "./types";

const hoje = hojeISO();

function loteCom(entries: DailyEntry[], extra: Partial<Lote> = {}): Lote {
  return {
    id: "l",
    numero: "1",
    dataEntrada: addDias(hoje, -28),
    quantidadeInicial: 1000,
    integradora: "",
    previsaoAbateDias: 42,
    percentualLucro: 0,
    entries,
    ...extra,
  };
}

function analisar(lote: Lote, medicoes: MedicaoRelatorio[] = []) {
  return analisarRelatorioLote(lote, "ross_ap95", fechamentoLote(lote), medicoes, hoje);
}

describe("relatório técnico do lote", () => {
  it("divides the gain between weighings by the days between them", () => {
    const entrada = addDias(hoje, -28);
    const lote = loteCom([
      { date: addDias(entrada, 7), mortalidade: 0, pesoMedioG: 200 },
      { date: addDias(entrada, 14), mortalidade: 0, pesoMedioG: 550 },
      { date: addDias(entrada, 21), mortalidade: 0, pesoMedioG: 1040 },
    ]);
    const a = analisar(lote);
    const ganhos = a.dias.map((d) => d.ganhoDiaG);
    expect(ganhos[1]).toBeCloseTo(50);
    expect(ganhos[2]).toBeCloseTo(70);
    expect(a.gpdRecenteG).toBeCloseTo(70);
    expect(a.gpdMedioG).toBeCloseTo((1040 - refPesoG(0, "ross_ap95", "misto")) / 21);
  });

  it("treats feed as measured only when it was entered on almost every day", () => {
    const entrada = addDias(hoje, -28);
    const lote = loteCom([{ date: addDias(entrada, 21), mortalidade: 0, pesoMedioG: 1000 }]);
    const todos = Array.from({ length: 28 }, (_, i) => ({
      data: addDias(entrada, i),
      consumo_racao_kg: 100,
      uniformidade_pct: null,
    }));
    const medido = analisar(lote, todos);
    expect(medido.consumo.fonte).toBe("medido");
    expect(medido.consumo.totalKg).toBeCloseTo(2800);
    expect(medido.ca.medida).toBe(true);
    expect(medido.nota.componentes.map((c) => c.id)).toContain("ca");

    const poucos = analisar(lote, todos.slice(0, 5));
    expect(poucos.consumo.fonte).toBe("parcial");
    expect(poucos.consumo.diasMedidos).toBe(5);
    // Sem medição completa, a CA é a estimada do fechamento e fica fora da nota.
    expect(poucos.consumo.totalKg).toBeCloseTo(fechamentoLote(lote).racaoConsumidaKg);
    expect(poucos.ca.medida).toBe(false);
    expect(poucos.nota.componentes.map((c) => c.id)).not.toContain("ca");

    expect(analisar(lote).consumo.fonte).toBe("estimado");
  });

  it("measures uniformity from the latest individual sample, or leaves it out", () => {
    const entrada = addDias(hoje, -28);
    const amostra = Array.from({ length: 20 }, (_, i) => ({
      id: String(i),
      sexo: "misto" as const,
      pesoG: i < 16 ? 1000 : 1300,
    }));
    const lote = loteCom([
      { date: addDias(entrada, 21), mortalidade: 0, pesoMedioG: 1060, amostraPesagem: amostra },
    ]);
    const a = analisar(lote);
    expect(a.uniformidade?.origem).toBe("amostra");
    expect(a.uniformidade?.n).toBe(20);
    expect(a.uniformidade?.pct).toBeCloseTo(80);
    expect(a.uniformidade?.cvPct).toBeGreaterThan(5);

    // Uniformidade lançada depois da amostra prevalece.
    const lancada = analisar(lote, [
      { data: addDias(entrada, 25), consumo_racao_kg: null, uniformidade_pct: 88 },
    ]);
    expect(lancada.uniformidade).toMatchObject({ pct: 88, origem: "lancada", cvPct: null });

    const semAmostra = analisar(loteCom([{ date: addDias(entrada, 21), mortalidade: 0 }]));
    expect(semAmostra.uniformidade).toBeNull();
    expect(semAmostra.nota.componentes.map((c) => c.id)).not.toContain("uniformidade");
  });

  it("scores weight and viability once each and has no score without data", () => {
    const entrada = addDias(hoje, -28);
    const ref = refPesoG(21, "ross_ap95", "misto");
    const bom = analisar(
      loteCom([{ date: addDias(entrada, 21), mortalidade: 5, pesoMedioG: Math.round(ref) }]),
    );
    expect(bom.nota.componentes.map((c) => c.id)).toEqual(["peso", "viabilidade"]);
    expect(bom.nota.estrelas).toBe(5);

    const leve = analisar(
      loteCom([{ date: addDias(entrada, 21), mortalidade: 5, pesoMedioG: Math.round(ref * 0.9) }]),
    );
    expect(leve.nota.estrelas).toBeLessThan(5);

    const vazio = analisarRelatorioLote(
      loteCom([], { dataEntrada: hoje }),
      "ross_ap95",
      fechamentoLote(loteCom([], { dataEntrada: hoje })),
      [],
      hoje,
    );
    expect(vazio.nota.indice).toBeNull();
    expect(vazio.nota.estrelas).toBe(0);
  });
});
