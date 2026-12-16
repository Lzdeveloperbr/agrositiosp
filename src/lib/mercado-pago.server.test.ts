import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  assinaturaAvisoValida,\n  avisoMercadoPagoAutenticado,
  erroMp,
  lerReferencia,
  linhaDoCartao,
  montarReferencia,
  valorCobrePlano,
  vencimentoAposPagamento,
} from "@/lib/mercado-pago.server";
import { diasParaVencer } from "@/lib/planos";

const ID = "3f2b8c1e-1d2a-4c9b-9f00-0a1b2c3d4e5f";

describe("referência do pagamento", () => {
  it("liga pagamento à granja, ao plano e ao tipo", () => {
    expect(lerReferencia(montarReferencia({ fazendaId: ID, plano: "premium" }, "mes"))).toEqual({
      fazendaId: ID,
      plano: "premium",
      tipo: "mes",
    });
    expect(lerReferencia(`${ID}:essencial`)?.tipo).toBe("cartao");
    expect(lerReferencia(`${ID}:ouro`)).toBeNull();
    expect(lerReferencia("qualquer coisa")).toBeNull();
    expect(lerReferencia(null)).toBeNull();
  });
});

describe("assinatura no cartão", () => {
  const base = { id: "pre1", external_reference: `${ID}:profissional` };
  it("autorizada libera até a próxima cobrança mais 3 dias de tolerância", () => {
    const l = linhaDoCartao({
      ...base,
      status: "authorized",
      next_payment_date: "2027-01-10T12:00:00.000Z",
    });
    expect(l).toMatchObject({ plano: "profissional", status: "ativa", auto_renova: true });
    expect(l?.expira_em).toBe("2027-01-13T12:00:00.000Z");
  });
  it("pausada (falta de pagamento) corta; cancelada mantém o mês pago", () => {
    expect(linhaDoCartao({ ...base, status: "paused" })).toMatchObject({
      status: "suspensa",
      expira_em: undefined,
    });
    expect(linhaDoCartao({ ...base, status: "cancelled" })).toMatchObject({
      status: "cancelada",
      auto_renova: false,
      expira_em: undefined,
    });
    expect(linhaDoCartao({ ...base, status: "pending" })?.status).toBe("pendente");
  });
  it("ignora referência de pagamento avulso ou desconhecida", () => {
    expect(
      linhaDoCartao({ id: "x", status: "authorized", external_reference: `${ID}:premium:mes` }),
    ).toBeNull();
    expect(linhaDoCartao({ id: "x", status: "authorized" })).toBeNull();
  });
});

describe("Pix e boleto", () => {
  const agora = new Date("2026-12-15T10:00:00.000Z");
  it("soma 30 dias ao que ainda resta, ou a partir de hoje se já venceu", () => {
    expect(vencimentoAposPagamento("2026-12-20T10:00:00.000Z", agora)).toBe(
      "2027-01-19T10:00:00.000Z",
    );
    expect(vencimentoAposPagamento("2026-11-01T00:00:00.000Z", agora)).toBe(
      "2027-01-14T10:00:00.000Z",
    );
    expect(vencimentoAposPagamento(null, agora)).toBe("2027-01-14T10:00:00.000Z");
  });
  it("só aceita valor que cobre o plano", () => {
    expect(valorCobrePlano(39.9, "profissional")).toBe(true);
    expect(valorCobrePlano(19.9, "profissional")).toBe(false);
    expect(valorCobrePlano(undefined, "essencial")).toBe(false);
  });
  it("conta os dias para vencer", () => {
    const a = {
      plano: "essencial" as const,
      status: "ativa" as const,
      origem: "mercado_pago" as const,
      autoRenova: false,
      expiraEm: "2026-12-18T09:00:00.000Z",
    };
    expect(diasParaVencer(a, agora)).toBe(3);
    expect(diasParaVencer({ ...a, expiraEm: null }, agora)).toBeNull();
  });
});

describe("assinatura secreta do aviso", () => {
  it("aceita só a assinatura feita com o segredo", () => {
    const segredo = "segredo-teste";
    const ts = "1700000000";
    const v1 = createHmac("sha256", segredo)
      .update(`id:123;request-id:req-1;ts:${ts};`)
      .digest("hex");
    const base = { segredo, xRequestId: "req-1", dataId: "123" };
    expect(assinaturaAvisoValida({ ...base, xSignature: `ts=${ts},v1=${v1}` })).toBe(true);
    expect(assinaturaAvisoValida({ ...base, xSignature: `ts=${ts},v1=${"0".repeat(64)}` })).toBe(
      false,
    );
    expect(assinaturaAvisoValida({ ...base, xSignature: null })).toBe(false);
  });

  it("exige x-signature quando o segredo do webhook está configurado", () => {
    const segredo = "segredo-teste";
    expect(
      avisoMercadoPagoAutenticado({
        segredo,
        xSignature: null,
        xRequestId: "req-1",
        dataId: "123",
      }),
    ).toBe(false);
    expect(
      avisoMercadoPagoAutenticado({
        segredo,
        xSignature: "ts=1700000000,v1=" + "0".repeat(64),
        xRequestId: "req-1",
        dataId: "123",
      }),
    ).toBe(false);
    expect(
      avisoMercadoPagoAutenticado({
        segredo: undefined,
        xSignature: null,
        xRequestId: null,
        dataId: null,
      }),
    ).toBe(true);
  });
});

describe("erroMp", () => {
  it("separa chave recusada, falha do Mercado Pago e pedido recusado", () => {
    expect(erroMp(401)).toMatch(/recusou a chave/);
    expect(erroMp(503)).toMatch(/não respondeu/);
    expect(erroMp(400, "invalid  back_urls")).toContain("(400: invalid back_urls)");
  });
});
