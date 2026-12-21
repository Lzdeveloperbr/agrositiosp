import { describe, expect, it } from "vitest";
import { hojeSaoPaulo, isoLocal, meioDiaSaoPaulo } from "./data";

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
});
