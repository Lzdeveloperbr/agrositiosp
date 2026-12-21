import { describe, expect, it } from "vitest";
import {
  confirmacaoExcluirLote,
  dadosDoForm,
  formDoLote,
  formNovoLote,
  validarFormLote,
} from "./lote-form";
import type { Lote } from "./types";

const lote = (over: Partial<Lote> = {}): Lote => ({
  id: "l1",
  numero: "44",
  dataEntrada: "2026-11-20",
  quantidadeInicial: 26000,
  integradora: "Integradora Sul",
  previsaoAbateDias: 45,
  percentualLucro: 12,
  linhagem: "cobb500",
  sexo: "macho",
  entries: [],
  ...over,
});

describe("formulário do lote", () => {
  it("repeats the latest lot's integrator, lineage and sex for a new lot", () => {
    const antigo = lote({ id: "a", dataEntrada: "2026-08-01", integradora: "Antiga" });
    const f = formNovoLote([antigo, lote()], "2026-12-20");
    expect(f).toMatchObject({
      numero: "",
      dataEntrada: "2026-12-20",
      quantidadeInicial: 26000,
      integradora: "Integradora Sul",
      linhagem: "cobb500",
      sexo: "macho",
      previsaoAbateDias: 45,
    });
    // Granja nova: nenhuma empresa ou linhagem inventada além do padrão do app.
    expect(formNovoLote([], "2026-12-20")).toMatchObject({
      integradora: "",
      linhagem: "ross_ap95",
      sexo: "misto",
      previsaoAbateDias: 42,
    });
  });

  it("validates a new lot with the same rules as before", () => {
    const base = { ...formNovoLote([lote()], "2026-12-20"), numero: "45" };
    expect(validarFormLote(base, "2026-12-20")).toBeNull();
    expect(validarFormLote({ ...base, numero: " " }, "2026-12-20")).toMatch(/número/);
    expect(validarFormLote({ ...base, dataEntrada: "2026-12-21" }, "2026-12-20")).toMatch(/futuro/);
    expect(validarFormLote({ ...base, quantidadeInicial: 0 }, "2026-12-20")).toMatch(/aves/);
    expect(validarFormLote({ ...base, previsaoAbateDias: 70 }, "2026-12-20")).toMatch(/28 e 60/);
    expect(validarFormLote({ ...base, percentualLucro: 120 }, "2026-12-20")).toMatch(/0% e 100%/);
  });

  it("keeps an edited lot consistent with the entries already recorded", () => {
    const l = lote({
      entries: [
        { date: "2026-11-21", mortalidade: 30, eliminados: 5 },
        { date: "2026-11-22", mortalidade: 20 },
      ],
    });
    const f = formDoLote(l);
    expect(validarFormLote(f, "2026-12-20", l)).toBeNull();
    expect(validarFormLote({ ...f, dataEntrada: "2026-11-22" }, "2026-12-20", l)).toMatch(
      /21\/11\/2026/,
    );
    expect(validarFormLote({ ...f, quantidadeInicial: 50 }, "2026-12-20", l)).toMatch(/55 baixas/);
  });

  it("rounds counts and trims texts before saving", () => {
    const f = {
      ...formDoLote(lote()),
      numero: " 46 ",
      quantidadeInicial: 25999.6,
      integradora: " Integradora Sul ",
      galpao: "  ",
    };
    expect(dadosDoForm(f)).toMatchObject({
      numero: "46",
      quantidadeInicial: 26000,
      integradora: "Integradora Sul",
      galpao: undefined,
    });
    expect(dadosDoForm({ ...f, galpao: " 2 " }).galpao).toBe("Galpão 2");
    expect(dadosDoForm({ ...f, galpao: "Aviário B" }).galpao).toBe("Aviário B");
  });

  it("says what goes with a deleted lot and suggests closing it instead", () => {
    const l = lote({ entries: [{ date: "2026-11-21", mortalidade: 3 }] });
    expect(confirmacaoExcluirLote(l)).toMatch(/lote 44 com 1 lançamento diário e as medições/);
    expect(confirmacaoExcluirLote(l)).toMatch(/Encerrar/);
    expect(confirmacaoExcluirLote(lote())).toMatch(/^Excluir o lote 44\? /);
  });
});
