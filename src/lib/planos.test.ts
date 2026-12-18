import { describe, expect, it } from "vitest";
import {
  cabeLote,
  precoPorDia,
  lerProdutoPlay,
  PLANOS,
  planoEfetivo,
  planoLibera,
  planoMinimo,
  produtoPlay,
  recursoDaRota,
  temAcesso,
  TODOS_PRODUTOS_PLAY,
  type Assinatura,
} from "./planos";

const agora = new Date("2026-12-14T12:00:00Z");
const ass = (p: Partial<Assinatura>): Assinatura => ({
  plano: "profissional",
  status: "ativa",
  origem: "google_play",
  expiraEm: "2027-01-14T12:00:00Z",
  autoRenova: true,
  ...p,
});

describe("planos", () => {
  it("each higher plan includes everything of the lower one", () => {
    for (const r of PLANOS.essencial.recursos) expect(PLANOS.profissional.recursos).toContain(r);
    for (const r of PLANOS.profissional.recursos) expect(PLANOS.premium.recursos).toContain(r);
    expect(planoLibera("essencial", "piloto")).toBe(false);
    expect(planoLibera("profissional", "abate")).toBe(true);
    expect(planoLibera("profissional", "ia")).toBe(false);
    expect(planoLibera("premium", "whatsapp")).toBe(true);
    expect(planoLibera(null, "base")).toBe(false);
    expect(planoMinimo("ia")).toBe("premium");
    expect(planoMinimo("relatorios")).toBe("profissional");
  });

  it("maps Play product ids both ways", () => {
    expect(produtoPlay("premium")).toBe("aviario_premium_mensal");
    expect(lerProdutoPlay("aviario_premium_anual")).toBeNull();
    expect(lerProdutoPlay("aviario_essencial_mensal")).toEqual({
      plano: "essencial",
      periodo: "mensal",
    });
    expect(lerProdutoPlay("outro")).toBeNull();
    expect(TODOS_PRODUTOS_PLAY).toEqual([
      "aviario_essencial_mensal",
      "aviario_profissional_mensal",
      "aviario_premium_mensal",
    ]);
  });

  it("monthly prices stay under R$ 2,50 a day", () => {
    for (const p of Object.values(PLANOS)) expect(precoPorDia(p)).toBeLessThan(2.5);
    expect(precoPorDia(PLANOS.essencial)).toBeLessThan(0.67);
  });

  it("limits active lots per plan", () => {
    expect(cabeLote("essencial", 0)).toBe(true);
    expect(cabeLote("essencial", 1)).toBe(false);
    expect(cabeLote("profissional", 3)).toBe(true);
    expect(cabeLote("profissional", 4)).toBe(false);
    expect(cabeLote("premium", 50)).toBe(true);
  });

  it("maps routes to features", () => {
    expect(recursoDaRota("/planejamento-abate")).toBe("abate");
    expect(recursoDaRota("/granja/abc")).toBe("base");
    expect(recursoDaRota("/")).toBe("base");
    expect(recursoDaRota("/agro-ia")).toBe("ia");
  });

  it("grants access by Play status, keeping paid time after cancellation", () => {
    expect(temAcesso(ass({}), agora)).toBe(true);
    // O Aviário Pro comercializa somente planos pagos: status de teste nunca libera acesso.
    expect(temAcesso(ass({ status: "teste" }), agora)).toBe(false);
    expect(temAcesso(ass({ status: "carencia", expiraEm: "2026-12-10T00:00:00Z" }), agora)).toBe(
      true,
    );
    expect(temAcesso(ass({ status: "cancelada" }), agora)).toBe(true);
    expect(temAcesso(ass({ status: "cancelada", expiraEm: "2026-12-01T00:00:00Z" }), agora)).toBe(
      false,
    );
    expect(temAcesso(ass({ status: "suspensa" }), agora)).toBe(false);
    expect(temAcesso(ass({ status: "expirada" }), agora)).toBe(false);
    expect(temAcesso(ass({ status: "ativa", expiraEm: "2026-12-01T00:00:00Z" }), agora)).toBe(
      false,
    );
    expect(temAcesso(ass({ origem: "cortesia", expiraEm: null }), agora)).toBe(true);
    expect(temAcesso(null, agora)).toBe(false);
    expect(planoEfetivo(ass({ plano: "premium" }), agora)).toBe("premium");
  });
});
