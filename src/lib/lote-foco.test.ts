import { describe, expect, it } from "vitest";
import { escolherLoteEmFoco, ordenarAtivos } from "./lote-foco";
import type { Lote } from "./types";

const lote = (id: string, dataEntrada: string, encerrado = false): Lote => ({
  id,
  numero: id,
  dataEntrada,
  quantidadeInicial: 20000,
  integradora: "",
  previsaoAbateDias: 42,
  percentualLucro: 0,
  entries: [],
  encerrado,
});

describe("lote em foco", () => {
  const galpao1 = lote("g1", "2026-11-22");
  const galpao2 = lote("g2", "2026-12-08");
  const encerrado = lote("velho", "2026-12-10", true);
  const programado = lote("prox", "2027-01-05");

  it("lists placed lots first, newest first, then scheduled lots, without closed ones", () => {
    const ativos = ordenarAtivos([galpao1, programado, encerrado, galpao2], "2026-12-20");
    expect(ativos.map((l) => l.id)).toEqual(["g2", "g1", "prox"]);
  });

  it("keeps the chosen lot while it is active and falls back to the newest placed lot", () => {
    const ativos = ordenarAtivos([galpao1, galpao2, encerrado], "2026-12-20");
    expect(escolherLoteEmFoco(ativos, "g1")?.id).toBe("g1");
    expect(escolherLoteEmFoco(ativos, null)?.id).toBe("g2");
    expect(escolherLoteEmFoco(ativos, "velho")?.id).toBe("g2");
    expect(escolherLoteEmFoco([], "g1")).toBeNull();
  });
});
