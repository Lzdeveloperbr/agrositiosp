import { describe, expect, it } from "vitest";
import { aviSmartUrl, montarContexto, resumoTexto } from "./aviSmart";
import { addDias, hojeISO } from "./data";
import type { Lote } from "./types";

const entrada = addDias(hojeISO(), -25);
const lote: Lote = {
  id: "l",
  numero: "7",
  dataEntrada: entrada,
  quantidadeInicial: 1000,
  integradora: "",
  previsaoAbateDias: 42,
  percentualLucro: 0,
  entries: [{ date: addDias(entrada, 21), mortalidade: 10, pesoMedioG: 1000 }],
};
const cfg = {
  larguraM: 14,
  comprimentoM: 120,
  alturaM: 3,
  totalExaustores: 10,
  linhagem: "ross_ap95" as const,
};

describe("contexto AVI Smart", () => {
  it("prefers the interior measurement and labels it", () => {
    const ctx = montarContexto(
      lote,
      cfg,
      { tempC: 35, umidade: 40, vento: 2 },
      { tempC: 27.5, umidade: 65 },
    );
    expect(ctx.tempC).toBe(27.5);
    expect(ctx.tempFonte).toBe("interna");
    expect(resumoTexto(ctx)).toContain("Dentro do galpão (medido hoje): 27.5ºC");
    expect(aviSmartUrl(ctx)).toContain("temp_fonte=interna");
  });

  it("labels external weather as not the house and uses the anchored weight forecast", () => {
    const ctx = montarContexto(lote, cfg, { tempC: 33, umidade: 50, vento: 1, cidade: "X" });
    expect(ctx.tempFonte).toBe("externa");
    expect(resumoTexto(ctx)).toContain("NÃO é o galpão");
    expect(ctx.pesoFonte).toBe("previsao");
    expect(ctx.pesoMedioG).toBeGreaterThan(1000);
    expect(ctx.avesVivas).toBe(990);
  });
});
