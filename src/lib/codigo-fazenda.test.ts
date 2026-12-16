import { describe, expect, it } from "vitest";
import { codigoAcessoSeguroValido, gerarCodigoAcessoSeguro } from "@/lib/codigo-fazenda";

describe("código de acesso de novas granjas", () => {
  it("gera 128 bits em hexadecimal maiúsculo", () => {
    const codigo = gerarCodigoAcessoSeguro((bytes) => {
      bytes.set(Array.from({ length: 16 }, (_, i) => i));
      return bytes;
    });
    expect(codigo).toBe("000102030405060708090A0B0C0D0E0F");
    expect(codigoAcessoSeguroValido(codigo)).toBe(true);
  });

  it("rejeita códigos curtos, espaços e caracteres fora de hexadecimal", () => {
    expect(codigoAcessoSeguroValido("GRANJA2026")).toBe(false);
    expect(codigoAcessoSeguroValido("0".repeat(31))).toBe(false);
    expect(codigoAcessoSeguroValido("G".repeat(32))).toBe(false);
  });
});
