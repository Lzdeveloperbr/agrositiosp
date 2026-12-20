import { describe, expect, it } from "vitest";
import { textoPdf } from "./pdf-texto";

describe("texto do PDF", () => {
  it("keeps Portuguese text and the WinAnsi signs the PDF font prints", () => {
    const texto = "Ração · 1.588 g — 27,5 °C, 14 aves/m² … “ok” • 5% ± 10%";
    expect(textoPdf(texto)).toBe(texto);
  });

  it("replaces signs the PDF font cannot print and drops emoji", () => {
    expect(textoPdf("100 − Mortalidade (≤5%) ≥ 320 ✓")).toBe("100 - Mortalidade (<=5%) >= 320 OK");
    expect(textoPdf("★★★")).toBe("***");
    expect(textoPdf("⚠️ Divergência estimado × físico")).toBe("Divergência estimado × físico");
    expect(textoPdf("R$\u00a012,50")).toBe("R$ 12,50");
  });
});
