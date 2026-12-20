import { describe, expect, it } from "vitest";
import { cidadeDe, linhaPropriedade, montarIdentidade } from "./relatorio-identidade";

describe("identidade dos relatórios", () => {
  it("usa o que a granja preencheu e completa com os dados do app", () => {
    const base = { fazendaNome: "Granja Boa Vista", cidade: "Bastos, São Paulo", operador: "Ana" };
    expect(montarIdentidade(null, base)).toEqual({
      nome: "Granja Boa Vista",
      local: "Bastos, São Paulo",
      proprietario: "",
      responsavel: "Ana",
    });
    expect(
      montarIdentidade(
        { nome: "  Sítio Bela Vista ", proprietario: "José", responsavel: " " },
        base,
      ),
    ).toEqual({
      nome: "Sítio Bela Vista",
      local: "Bastos, São Paulo",
      proprietario: "José",
      responsavel: "Ana",
    });
  });

  it("nunca deixa o cabeçalho sem nome nem com separador sobrando", () => {
    const vazia = montarIdentidade(null, {});
    expect(vazia.nome).toBe("Aviário Pro");
    expect(linhaPropriedade(vazia)).toBe("Aviário Pro");
    expect(linhaPropriedade({ ...vazia, nome: "Granja X", local: "Tupã - SP" })).toBe(
      "Granja X · Tupã - SP",
    );
  });

  it("extrai a cidade dos formatos usados no app", () => {
    expect(cidadeDe("Bastos, São Paulo")).toBe("Bastos");
    expect(cidadeDe("Meridiano - SP")).toBe("Meridiano");
    expect(cidadeDe("Embu-Guaçu")).toBe("Embu-Guaçu");
    expect(cidadeDe("")).toBe("");
  });
});
