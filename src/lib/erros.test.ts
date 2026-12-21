import { describe, expect, it } from "vitest";
import { mensagemDeErro } from "./erros";

describe("mensagemDeErro", () => {
  it("traduz a falta de sinal em qualquer navegador", () => {
    const esperado = "Sem conexão com a internet. Tente de novo quando o sinal voltar.";
    expect(mensagemDeErro(new TypeError("Failed to fetch"))).toBe(esperado);
    expect(mensagemDeErro(new TypeError("NetworkError when attempting to fetch resource."))).toBe(
      esperado,
    );
    expect(mensagemDeErro(new TypeError("Load failed"))).toBe(esperado);
    expect(mensagemDeErro({ message: "TypeError: fetch failed", code: "" })).toBe(esperado);
  });

  it("tira a mensagem de dentro da resposta do servidor", () => {
    expect(
      mensagemDeErro(new Error('{"message":"Não foi possível verificar o acesso à granja."}')),
    ).toBe("Não foi possível verificar o acesso à granja.");
  });

  it("traduz as exceções das funções da granja no banco", () => {
    expect(mensagemDeErro({ message: "nome_invalido", code: "P0001" })).toBe(
      "O nome da granja precisa ter de 2 a 120 letras.",
    );
    expect(
      mensagemDeErro({ message: "codigo_invalido: gere um novo código seguro no aplicativo" }),
    ).toBe("Código inválido. Gere um novo código no aplicativo.");
    expect(mensagemDeErro({ message: "codigo_igual" })).toMatch(/igual ao atual/);
  });

  it("traduz códigos do Postgres e textos técnicos em inglês", () => {
    expect(
      mensagemDeErro({
        message: 'new row violates row-level security policy for table "lotes"',
        code: "42501",
      }),
    ).toMatch(/Sem permissão/);
    expect(
      mensagemDeErro({ message: "duplicate key value violates unique constraint", code: "" }),
    ).toBe("Esse registro já existe.");
  });

  it("deixa como está o que já foi escrito para a pessoa e usa o padrão sem mensagem", () => {
    expect(mensagemDeErro(new Error("Código da granja inválido."))).toBe(
      "Código da granja inválido.",
    );
    expect(mensagemDeErro(null, "Falhou.")).toBe("Falhou.");
    expect(mensagemDeErro({}, "Falhou.")).toBe("Falhou.");
  });

  it("conexão cancelada por demora", () => {
    const abortado = new DOMException("The operation was aborted.", "AbortError");
    expect(mensagemDeErro(abortado)).toBe("A conexão demorou demais. Tente de novo.");
  });
});
