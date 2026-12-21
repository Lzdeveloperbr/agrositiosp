import { describe, expect, it } from "vitest";
import { arredondar, toCSV } from "./exportar";

describe("toCSV", () => {
  it("escreve números com vírgula decimal, sem ruído de ponto flutuante", () => {
    const csv = toCSV([{ ca: 1.65, custo: 0.1 + 0.2, aves: 32000, peso: 3.25 }]);
    expect(csv).toBe("ca;custo;aves;peso\r\n1,65;0,3;32000;3,25");
  });

  it("arredondar devolve número, para o Excel não ler 1.650 como milhar", () => {
    expect(arredondar(1.65, 3)).toBe(1.65);
    expect(toCSV([{ ca: arredondar(1.6504, 3) }])).toBe("ca\r\n1,65");
    expect(arredondar(Number.NaN, 2)).toBe(0);
  });

  it("deixa vazios valores ausentes ou não finitos", () => {
    expect(toCSV([{ a: null, b: undefined, c: Number.POSITIVE_INFINITY }])).toBe("a;b;c\r\n;;");
  });

  it("protege separador, aspas e quebras de linha", () => {
    expect(toCSV([{ obs: 'cama "nova"; trocada\nontem' }])).toBe(
      'obs\r\n"cama ""nova""; trocada\nontem"',
    );
  });

  it("texto digitado que começa como fórmula não vira fórmula no Excel", () => {
    expect(toCSV([{ obs: "=SOMA(A1:A9)" }, { obs: "- trocou a cama" }, { obs: "@x" }])).toBe(
      "obs\r\n'=SOMA(A1:A9)\r\n'- trocou a cama\r\n'@x",
    );
    // Números negativos continuam números.
    expect(toCSV([{ saldo: -12.5 }])).toBe("saldo\r\n-12,5");
  });

  it("sem linhas, não gera nada", () => {
    expect(toCSV([])).toBe("");
  });
});
