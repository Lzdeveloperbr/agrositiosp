import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  PRECOS_LOTE_PADRAO,
  custosDosLotes,
  lerPrecosLote,
  precoKgVivoAtual,
  salvarPrecosLote,
} from "./precos-lote";
import { fechamentoLote } from "./fechamentoLote";
import { addDias, hojeISO } from "./data";
import type { Lote } from "./types";

const CHAVE = "agro:financeiro-lote:params";
let store: Record<string, string>;
const g = globalThis as unknown as Record<string, unknown>;

beforeEach(() => {
  store = {};
  g.localStorage = {
    getItem: (k: string) => store[k] ?? null,
    setItem: (k: string, v: string) => (store[k] = v),
    removeItem: (k: string) => delete store[k],
  };
});
afterEach(() => {
  delete g.localStorage;
});

const lote = (extra: Partial<Lote> = {}): Lote => ({
  id: "l",
  numero: "1",
  dataEntrada: addDias(hojeISO(), -20),
  quantidadeInicial: 1000,
  integradora: "",
  previsaoAbateDias: 42,
  percentualLucro: 0,
  entries: [],
  ...extra,
});

describe("preços dos lotes neste aparelho", () => {
  it("uses the example prices until the farmer types their own", () => {
    expect(lerPrecosLote()).toEqual(PRECOS_LOTE_PADRAO);
    expect(precoKgVivoAtual()).toEqual({ valor: 5.5, exemplo: true });
  });

  it("saves only the field that changed, keeping the others as examples", () => {
    salvarPrecosLote({ precoKgVivo: 6.2 });
    expect(JSON.parse(store[CHAVE])).toEqual({ precoKgVivo: 6.2 });
    salvarPrecosLote({ precoRacaoKg: 2.35 });
    expect(JSON.parse(store[CHAVE])).toEqual({ precoKgVivo: 6.2, precoRacaoKg: 2.35 });
    expect(lerPrecosLote()).toEqual({
      ...PRECOS_LOTE_PADRAO,
      precoKgVivo: 6.2,
      precoRacaoKg: 2.35,
    });
  });

  it("uses the typed live-weight price, and a cleared field as no price", () => {
    salvarPrecosLote({ precoKgVivo: 6.1 });
    expect(precoKgVivoAtual()).toEqual({ valor: 6.1, exemplo: false });
    // Campo apagado: sem preço, a receita é zero em todas as telas (não volta ao exemplo).
    salvarPrecosLote({ precoKgVivo: 0 });
    expect(precoKgVivoAtual()).toEqual({ valor: 0, exemplo: false });
  });

  it("ignores broken or negative values saved on the device", () => {
    store[CHAVE] = JSON.stringify({ precoKgVivo: "abc", precoPintinho: -1, precoRacaoKg: "2.4" });
    expect(lerPrecosLote()).toEqual({ ...PRECOS_LOTE_PADRAO, precoRacaoKg: 2.4 });
    store[CHAVE] = "{quebrado";
    expect(lerPrecosLote()).toEqual(PRECOS_LOTE_PADRAO);
  });

  it("gives every screen the same revenue for the same lot", () => {
    salvarPrecosLote({ precoKgVivo: 6, precoPintinho: 3, precoRacaoKg: 2.2, outrosCustos: 1500 });
    // Um preço antigo gravado no lote não muda a conta: vale o digitado neste aparelho.
    const l = lote({
      precoKgVivo: 4.9,
      entries: [{ date: addDias(hojeISO(), -1), mortalidade: 10 }],
    });
    const f = fechamentoLote(l, undefined, custosDosLotes());
    expect(f.precoKgVivo).toBe(6);
    expect(f.receitaEstimada).toBeCloseTo(f.pesoVivoFinalKg * 6);
    expect(f.custoPintinhos).toBe(3000);
    expect(f.custoOutros).toBe(1500);
    expect(f.custoRacao).toBeCloseTo(f.racaoTotalKg * 2.2);
  });
});
