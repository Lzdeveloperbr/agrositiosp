import { describe, expect, it } from "vitest";
import { hojeSaoPaulo, isoLocal, meioDiaSaoPaulo, noRelogioDeSaoPaulo } from "./data";

describe("dia de Brasília no servidor", () => {
  it("às 22h30 de Brasília ainda é o mesmo dia, mesmo já sendo o dia seguinte em UTC", () => {
    const noite = new Date("2026-12-20T22:30:00-03:00");
    expect(noite.toISOString().slice(0, 10)).toBe("2026-12-21");
    expect(hojeSaoPaulo(noite)).toBe("2026-12-20");
    const meioDia = meioDiaSaoPaulo(noite);
    expect(isoLocal(meioDia)).toBe("2026-12-20");
    expect(meioDia.getHours()).toBe(12);
  });

  it("de madrugada em UTC, Brasília ainda está no dia anterior", () => {
    expect(hojeSaoPaulo(new Date("2026-01-01T02:00:00Z"))).toBe("2025-12-31");
  });

  it("leva instantes reais para o relógio de Brasília, como o app vê", () => {
    const real = new Date("2026-12-20T17:05:09.250Z"); // 14:05:09 em Brasília
    const local = noRelogioDeSaoPaulo(real);
    expect(isoLocal(local)).toBe("2026-12-20");
    expect([local.getHours(), local.getMinutes(), local.getSeconds()]).toEqual([14, 5, 9]);
    expect(local.getMilliseconds()).toBe(250);
    // 01:30 UTC ainda é a noite anterior em Brasília.
    const madrugada = noRelogioDeSaoPaulo(new Date("2026-12-21T01:30:00Z"));
    expect(isoLocal(madrugada)).toBe("2026-12-20");
    expect(madrugada.getHours()).toBe(22);
  });
});
