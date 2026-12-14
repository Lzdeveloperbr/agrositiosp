import { describe, expect, it } from "vitest";
import { fechamentoLote } from "./fechamentoLote";
import { addDias, hojeISO } from "./data";
import { refPesoG } from "./silo";
import type { Lote } from "./types";

const hoje = hojeISO();

describe("fechamento do lote", () => {
  it("compares the last weighing with the reference at the weighing age, using the lot's sex", () => {
    const entrada = addDias(hoje, -26);
    const lote: Lote = {
      id: "l",
      numero: "1",
      dataEntrada: entrada,
      quantidadeInicial: 1000,
      integradora: "",
      previsaoAbateDias: 42,
      percentualLucro: 0,
      sexo: "macho",
      entries: [{ date: addDias(entrada, 21), mortalidade: 10, pesoMedioG: 900 }],
    };
    const f = fechamentoLote(lote);
    const ref21 = refPesoG(21, "ross_ap95", "macho");
    expect(f.pesoMetaG).toBeCloseTo(ref21);
    expect(f.pesoVsMetaPct).toBeCloseTo(((900 - ref21) / ref21) * 100);
    expect(f.vivas).toBe(990);
  });

  it("freezes the age of a closed lot at its last record", () => {
    const entrada = addDias(hoje, -200);
    const lote: Lote = {
      id: "l",
      numero: "1",
      dataEntrada: entrada,
      quantidadeInicial: 1000,
      integradora: "",
      previsaoAbateDias: 42,
      percentualLucro: 0,
      encerrado: true,
      entries: [{ date: addDias(entrada, 43), mortalidade: 1, pesoMedioG: 3000 }],
    };
    const f = fechamentoLote(lote);
    expect(f.idade).toBe(43);
    expect(f.pesoVivoKg).toBeCloseTo((999 * 3000) / 1000);
  });
});
