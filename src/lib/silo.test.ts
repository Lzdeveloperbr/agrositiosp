import { describe, expect, it } from "vitest";
import { calcularSilo, CFG_PADRAO, type SiloInput } from "./silo";

// Lote de 22 mil aves alojado em 08/12; "agora" é 21/12 às 19h (D13).
const base = (mudar: Partial<SiloInput> = {}): SiloInput => ({
  agora: new Date(2026, 11, 21, 19, 0, 0),
  alojamento: "2026-12-08",
  qtdInicial: 22000,
  previsaoAbateDias: 42,
  linhagem: "cobb500",
  sexo: "macho",
  entries: [{ date: "2026-12-15", pesoMedioG: 219 }],
  entregas: [],
  pesagens: [],
  cfg: CFG_PADRAO,
  ...mudar,
});

const aviso = (s: ReturnType<typeof calcularSilo>) =>
  s.alertas.find((a) => a.titulo.includes("Entregas anteriores não lançadas"));

describe("calcularSilo: início do balanço", () => {
  it("com a primeira entrega lançada no meio do lote, conta a partir dela", () => {
    const s = calcularSilo(base({ entregas: [{ data: "2026-12-21", hora: "08:00", kg: 8000 }] }));
    const consumoDesdeEntrega = s.integrarConsumo(
      new Date(2026, 11, 21, 8, 0, 0),
      new Date(2026, 11, 21, 19, 0, 0),
    );
    expect(s.estoqueAtualKg).toBeCloseTo(8000 - consumoDesdeEntrega, 0);
    expect(s.estoqueAtualKg).toBeGreaterThan(6000);
    expect(s.alertas.some((a) => a.nivel === "critico")).toBe(false);
    expect(aviso(s)?.detalhe).toContain("D13");
    expect(s.confianca).toBeLessThanOrEqual(45);
  });

  it("com a ração entregue antes do alojamento, desconta o consumo desde o alojamento", () => {
    const s = calcularSilo(base({ entregas: [{ data: "2026-12-07", kg: 18000 }] }));
    const consumo = s.integrarConsumo(new Date(2026, 11, 8), new Date(2026, 11, 21, 19, 0, 0));
    expect(s.estoqueAtualKg).toBeCloseTo(Math.max(0, 18000 - consumo), 0);
    expect(aviso(s)).toBeUndefined();
  });

  it("lote alojado hoje com a ração entregue ontem não fica com o silo zerado", () => {
    const s = calcularSilo(
      base({
        alojamento: "2026-12-21",
        entries: [],
        entregas: [{ data: "2026-12-20", hora: "15:00", kg: 18000 }],
      }),
    );
    expect(s.estoqueAtualKg).toBeGreaterThan(17500);
    expect(s.alertas.some((a) => a.nivel === "critico" || a.nivel === "alto")).toBe(false);
  });

  it("entrega no dia seguinte ao alojamento ainda vale como início normal", () => {
    const s = calcularSilo(base({ entregas: [{ data: "2026-12-09", kg: 18000 }] }));
    expect(aviso(s)).toBeUndefined();
  });

  it("com pesagem do silo, parte da pesagem e não avisa", () => {
    const s = calcularSilo(
      base({
        entregas: [{ data: "2026-12-21", hora: "08:00", kg: 8000 }],
        pesagens: [{ medidoEm: "2026-12-21T07:00:00", kg: 2500 }],
      }),
    );
    const consumo = s.integrarConsumo(
      new Date(2026, 11, 21, 7, 0, 0),
      new Date(2026, 11, 21, 19, 0, 0),
    );
    expect(s.estoqueAtualKg).toBeCloseTo(2500 + 8000 - consumo, 0);
    expect(aviso(s)).toBeUndefined();
  });
});
