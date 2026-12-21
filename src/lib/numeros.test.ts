import { describe, expect, it } from "vitest";
import {
  lerCampoNumero,
  lerDecimal,
  numBR,
  numeroParaCampo,
  pctBR,
  qtd,
  reaisEixo,
} from "./numeros";

describe("números no formato brasileiro", () => {
  it("reads typed decimals with comma or dot", () => {
    expect(lerDecimal("2,85")).toBe(2.85);
    expect(lerDecimal("2.85")).toBe(2.85);
    expect(lerDecimal("1.250,5")).toBe(1250.5);
    expect(lerDecimal("R$ 5,50")).toBe(5.5);
    expect(lerDecimal("2,")).toBe(2);
    expect(lerDecimal("")).toBe(0);
    expect(lerDecimal("abc")).toBe(0);
  });

  it("reads form fields, with dots as thousands only where values are large", () => {
    expect(lerCampoNumero("")).toBeNull();
    expect(lerCampoNumero("  ")).toBeNull();
    expect(lerCampoNumero("27,5")).toBe(27.5);
    expect(lerCampoNumero("0")).toBe(0);
    // CA e preços: o ponto sozinho é decimal.
    expect(lerCampoNumero("1.650")).toBe(1.65);
    // kg, g, litros e reais: "3.250" é três mil duzentos e cinquenta.
    expect(lerCampoNumero("3.250", true)).toBe(3250);
    expect(lerCampoNumero("12.500", true)).toBe(12500);
    expect(lerCampoNumero("1.234.567", true)).toBe(1234567);
    expect(lerCampoNumero("3.250,5", true)).toBe(3250.5);
    expect(lerCampoNumero("2.85", true)).toBe(2.85);
    expect(lerCampoNumero("3250", true)).toBe(3250);
    expect(numeroParaCampo(2.85)).toBe("2,85");
    expect(numeroParaCampo(3250)).toBe("3250");
    expect(numeroParaCampo(null)).toBe("");
    expect(numeroParaCampo(Number.NaN)).toBe("");
  });

  it("agrees the word with the quantity", () => {
    expect(qtd(1, "dia", "dias")).toBe("1 dia");
    expect(qtd(0, "dia", "dias")).toBe("0 dias");
    expect(qtd(3, "ação", "ações")).toBe("3 ações");
    expect(qtd(1200, "ave", "aves")).toBe("1.200 aves");
    expect(qtd(1, "lote ativo", "lotes ativos")).toBe("1 lote ativo");
  });

  it("formats chart axes and percentages", () => {
    // Intl separa "R$" e "mil" com espaço não separável.
    const esp = (s: string) => s.replace(/\s/g, " ");
    expect(numBR(1.35)).toBe("1,35");
    expect(numBR(12000)).toBe("12.000");
    expect(esp(reaisEixo(12000))).toBe("R$ 12 mil");
    expect(esp(reaisEixo(1530000))).toBe("R$ 1,5 mi");
    expect(pctBR(0.784, 2)).toBe("0,78%");
    expect(pctBR(11)).toBe("11,0%");
  });
});
