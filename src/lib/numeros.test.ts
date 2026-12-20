import { describe, expect, it } from "vitest";
import { lerDecimal, numeroEixo, pctBR, reaisEixo } from "./numeros";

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

  it("formats chart axes and percentages", () => {
    // Intl separa "R$" e "mil" com espaço não separável.
    const esp = (s: string) => s.replace(/\s/g, " ");
    expect(numeroEixo(1.35)).toBe("1,35");
    expect(numeroEixo(12000)).toBe("12.000");
    expect(esp(reaisEixo(12000))).toBe("R$ 12 mil");
    expect(esp(reaisEixo(1530000))).toBe("R$ 1,5 mi");
    expect(pctBR(0.784, 2)).toBe("0,78%");
    expect(pctBR(11)).toBe("11,0%");
  });
});
