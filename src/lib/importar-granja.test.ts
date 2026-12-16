import { describe, expect, it } from "vitest";
import {
  lerCopia,
  validarDestinoImportacao,
  validarOrigemCopia,
} from "@/lib/importar-granja.functions";

const ID = "3f2b8c1e-1d2a-4c9b-9f00-0a1b2c3d4e5f";

describe("importar cópia da granja", () => {
  it("lê a cópia do backup e prende todas as linhas à granja da cópia", () => {
    const c = lerCopia(
      JSON.stringify({
        fazenda: { id: ID.toUpperCase(), nome: " Granja Boa Vista ", codigo: "boa2026" },
        lotes: [{ id: "l1", fazenda_id: "outra-granja", numero: "1" }],
        lote_medicoes: [],
        assinaturas: [{ plano: "premium", status: "ativa" }],
        tabela_estranha: [{ id: 1 }],
        tarefas: { erro: "não exportado" },
      }),
    );
    expect(c.fazenda).toEqual({ id: ID, nome: "Granja Boa Vista", codigo: "BOA2026" });
    expect(c.tabelas["lotes"]).toEqual([{ id: "l1", fazenda_id: ID, numero: "1" }]);
    // Assinatura nunca vem da cópia; tabelas desconhecidas ou com erro ficam de fora.
    expect(c.tabelas["assinaturas"]).toBeUndefined();
    expect(c.tabelas["tabela_estranha"]).toBeUndefined();
    expect(c.tabelas["tarefas"]).toBeUndefined();
  });

  it("só aceita importar uma cópia cuja granja existe no banco legado com o mesmo ID", () => {
    const copia = lerCopia(JSON.stringify({ fazenda: { id: ID, nome: "Granja", codigo: "A1" } }));
    expect(() => validarOrigemCopia(copia, { id: ID })).not.toThrow();
    expect(() => validarOrigemCopia(copia, { id: "00000000-0000-0000-0000-000000000000" })).toThrow(
      /não foi reconhecida/,
    );
    expect(() => validarOrigemCopia(copia, null)).toThrow(/não foi reconhecida/);
  });

  it("permite retomar uma importação parcial da mesma granja sem sobrescrever outra", () => {
    const copia = lerCopia(JSON.stringify({ fazenda: { id: ID, nome: "Granja", codigo: "A1" } }));
    expect(validarDestinoImportacao(copia, null, null)).toBe(true);
    expect(validarDestinoImportacao(copia, { id: ID, codigo_acesso: "A1" }, { id: ID })).toBe(
      false,
    );
    expect(() => validarDestinoImportacao(copia, { id: ID, codigo_acesso: "OUTRO" }, null)).toThrow(
      /dados de acesso não conferem/,
    );
    expect(() =>
      validarDestinoImportacao(copia, null, { id: "00000000-0000-0000-0000-000000000000" }),
    ).toThrow(/Já existe uma granja/);
  });

  it("recusa arquivo que não é cópia do app", () => {
    expect(() => lerCopia("não é json")).toThrow(/Arquivo inválido/);
    expect(() => lerCopia(JSON.stringify({ lotes: [] }))).toThrow(/não tem os dados da granja/);
    expect(() =>
      lerCopia(JSON.stringify({ fazenda: { id: "x", nome: "a", codigo: "A" } })),
    ).toThrow(/não tem os dados da granja/);
  });
});
