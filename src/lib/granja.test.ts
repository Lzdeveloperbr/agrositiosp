import { describe, expect, it } from "vitest";
import { calcularResumoLote, dataDeReferencia } from "./granja";
import { addDias, hojeISO } from "./data";
import type { Lote } from "./types";

const hoje = hojeISO();

function lote(parcial: Partial<Lote>): Lote {
  return {
    id: "l",
    numero: "1",
    dataEntrada: addDias(hoje, -10),
    quantidadeInicial: 1000,
    integradora: "",
    previsaoAbateDias: 42,
    percentualLucro: 0,
    entries: [],
    ...parcial,
  };
}

describe("resumo do lote", () => {
  it("counts an active lot's age up to today", () => {
    expect(calcularResumoLote(lote({})).idade).toBe(10);
  });

  it("stops a closed lot at its last record instead of aging with the calendar", () => {
    const entrada = addDias(hoje, -130);
    const fechado = lote({
      encerrado: true,
      dataEntrada: entrada,
      entries: [
        { date: addDias(entrada, 35), mortalidade: 5, pesoMedioG: 2300 },
        { date: addDias(entrada, 44), mortalidade: 3, pesoMedioG: 3000 },
      ],
    });
    const r = calcularResumoLote(fechado);
    expect(r.idade).toBe(44);
    expect(r.diasSemPesar).toBe(0);
    expect(Math.round(r.pesoProjetadoHojeG)).toBe(3000);
    expect(r.vivas).toBe(992);
  });

  it("uses today for a closed lot without records", () => {
    const sem = lote({ encerrado: true });
    expect(dataDeReferencia(sem).toDateString()).toBe(new Date().toDateString());
  });
});
