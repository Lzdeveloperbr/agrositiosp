import { describe, expect, it, vi } from "vitest";
import { erroDeVersaoAntiga, recarregarParaVersaoNova } from "./versao-nova";

function memoria(): Pick<Storage, "getItem" | "setItem"> {
  const dados = new Map<string, string>();
  return {
    getItem: (k) => dados.get(k) ?? null,
    setItem: (k, v) => void dados.set(k, v),
  };
}

describe("erroDeVersaoAntiga", () => {
  it("reconhece arquivo antigo que sumiu depois da publicação, em cada navegador", () => {
    expect(
      erroDeVersaoAntiga(
        new TypeError("Failed to fetch dynamically imported module: https://x/assets/silo-Ab12.js"),
      ),
    ).toBe(true);
    expect(erroDeVersaoAntiga(new TypeError("error loading dynamically imported module"))).toBe(
      true,
    );
    expect(erroDeVersaoAntiga(new TypeError("Importing a module script failed."))).toBe(true);
    expect(erroDeVersaoAntiga(new Error("Unable to preload CSS for /assets/a.css"))).toBe(true);
  });

  it("não confunde com outros erros da tela", () => {
    expect(erroDeVersaoAntiga(new Error("Cannot read properties of undefined"))).toBe(false);
    expect(erroDeVersaoAntiga(new TypeError("Failed to fetch"))).toBe(false);
    expect(erroDeVersaoAntiga(null)).toBe(false);
  });
});

describe("recarregarParaVersaoNova", () => {
  it("recarrega uma vez e não entra em laço se a versão nova também falhar", () => {
    const armazenamento = memoria();
    const recarregar = vi.fn();
    expect(recarregarParaVersaoNova(1_000_000, armazenamento, recarregar)).toBe(true);
    expect(recarregarParaVersaoNova(1_010_000, armazenamento, recarregar)).toBe(false);
    expect(recarregar).toHaveBeenCalledTimes(1);
    // Numa publicação futura, volta a recarregar sozinho.
    expect(recarregarParaVersaoNova(1_100_000, armazenamento, recarregar)).toBe(true);
    expect(recarregar).toHaveBeenCalledTimes(2);
  });

  it("sem onde registrar a tentativa, não recarrega sozinho", () => {
    const recarregar = vi.fn();
    expect(recarregarParaVersaoNova(1, undefined, recarregar)).toBe(false);
    const quebrado = {
      getItem: () => null,
      setItem: () => {
        throw new Error("cota");
      },
    };
    expect(recarregarParaVersaoNova(1, quebrado, recarregar)).toBe(false);
    expect(recarregar).not.toHaveBeenCalled();
  });
});
