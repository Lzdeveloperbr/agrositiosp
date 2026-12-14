import { afterEach, describe, expect, it, vi } from "vitest";
import { consultarAssinatura, jwtContaServico, paraLinha } from "./google-play.server";

async function contaDeTeste() {
  const par = await crypto.subtle.generateKey(
    {
      name: "RSASSA-PKCS1-v1_5",
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["sign", "verify"],
  );
  const pkcs8 = new Uint8Array(await crypto.subtle.exportKey("pkcs8", par.privateKey));
  const pem = `-----BEGIN PRIVATE KEY-----\n${btoa(String.fromCharCode(...pkcs8))}\n-----END PRIVATE KEY-----\n`;
  return {
    conta: { client_email: "svc@proj.iam.gserviceaccount.com", private_key: pem },
    publica: par.publicKey,
  };
}

afterEach(() => vi.unstubAllGlobals());

describe("Google Play", () => {
  it("signs a service-account JWT that verifies with the public key", async () => {
    const { conta, publica } = await contaDeTeste();
    const jwt = await jwtContaServico(conta, 1_800_000_000);
    const [h, p, s] = jwt.split(".");
    const dec = (x: string) =>
      Uint8Array.from(atob(x.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
    const ok = await crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5",
      publica,
      dec(s),
      new TextEncoder().encode(`${h}.${p}`),
    );
    expect(ok).toBe(true);
    const payload = JSON.parse(new TextDecoder().decode(dec(p)));
    expect(payload).toMatchObject({
      iss: conta.client_email,
      scope: "https://www.googleapis.com/auth/androidpublisher",
      exp: 1_800_003_600,
    });
  });

  it("maps Play subscription states, free trial and cancelled-but-paid", () => {
    const base = {
      lineItems: [
        {
          productId: "aviario_profissional_mensal",
          expiryTime: "2027-01-01T00:00:00Z",
          autoRenewingPlan: { autoRenewEnabled: true },
        },
      ],
    };
    expect(paraLinha({ ...base, subscriptionState: "SUBSCRIPTION_STATE_ACTIVE" })).toMatchObject({
      plano: "profissional",
      periodo: "mensal",
      status: "ativa",
      auto_renova: true,
    });
    expect(
      paraLinha({
        subscriptionState: "SUBSCRIPTION_STATE_ACTIVE",
        lineItems: [{ ...base.lineItems[0], offerPhase: { freeTrial: {} } }],
      })?.status,
    ).toBe("teste");
    expect(paraLinha({ ...base, subscriptionState: "SUBSCRIPTION_STATE_CANCELED" })?.status).toBe(
      "cancelada",
    );
    expect(paraLinha({ ...base, subscriptionState: "SUBSCRIPTION_STATE_ON_HOLD" })?.status).toBe(
      "suspensa",
    );
    expect(
      paraLinha({
        subscriptionState: "SUBSCRIPTION_STATE_ACTIVE",
        lineItems: [{ productId: "outro_app" }],
      }),
    ).toBeNull();
  });

  it("gets an access token and queries subscriptionsv2 by purchase token", async () => {
    const { conta } = await contaDeTeste();
    const chamadas: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => {
      chamadas.push(url);
      if (url.includes("oauth2"))
        return new Response(JSON.stringify({ access_token: "tok", expires_in: 3600 }));
      return new Response(
        JSON.stringify({
          subscriptionState: "SUBSCRIPTION_STATE_ACTIVE",
          lineItems: [{ productId: "aviario_premium_mensal" }],
        }),
      );
    });
    const sub = await consultarAssinatura("abc/123", conta, "br.com.aviariopro");
    expect(sub.lineItems?.[0].productId).toBe("aviario_premium_mensal");
    expect(chamadas[1]).toContain(
      "/applications/br.com.aviariopro/purchases/subscriptionsv2/tokens/abc%2F123",
    );
  });
});
