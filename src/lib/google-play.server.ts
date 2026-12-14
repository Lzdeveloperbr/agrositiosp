/**
 * Google Play Developer API (somente servidor): consulta e confirma assinaturas.
 * Autentica com uma conta de serviço (JSON em GOOGLE_PLAY_SERVICE_ACCOUNT_JSON) via JWT RS256,
 * usando WebCrypto (funciona no Cloudflare Workers e no Node).
 */
import { lerProdutoPlay, type PlanoId, type Periodo, type StatusAssinatura } from "@/lib/planos";

export type ContaServico = { client_email: string; private_key: string; token_uri?: string };

const ESCOPO = "https://www.googleapis.com/auth/androidpublisher";
const API = "https://androidpublisher.googleapis.com/androidpublisher/v3/applications";

const b64url = (bytes: Uint8Array | string) => {
  const bin = typeof bytes === "string" ? bytes : String.fromCharCode(...bytes);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

function pemParaPkcs8(pem: string): ArrayBuffer {
  const b64 = pem.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
}

export async function jwtContaServico(
  conta: ContaServico,
  agoraSeg = Math.floor(Date.now() / 1000),
) {
  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const payload = b64url(
    JSON.stringify({
      iss: conta.client_email,
      scope: ESCOPO,
      aud: conta.token_uri ?? "https://oauth2.googleapis.com/token",
      iat: agoraSeg,
      exp: agoraSeg + 3600,
    }),
  );
  const chave = await crypto.subtle.importKey(
    "pkcs8",
    pemParaPkcs8(conta.private_key),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const assinatura = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    chave,
    new TextEncoder().encode(`${header}.${payload}`),
  );
  return `${header}.${payload}.${b64url(new Uint8Array(assinatura))}`;
}

let cacheToken: { valor: string; expira: number } | null = null;

export function lerContaServico(): ContaServico {
  const raw = process.env["GOOGLE_PLAY_SERVICE_ACCOUNT_JSON"];
  if (!raw) throw new Error("Cobrança do Google Play ainda não configurada no servidor.");
  const c = JSON.parse(raw) as ContaServico;
  if (!c.client_email || !c.private_key)
    throw new Error("Conta de serviço do Google Play inválida.");
  return c;
}

export function nomePacote(): string {
  const p = process.env["GOOGLE_PLAY_PACKAGE_NAME"];
  if (!p) throw new Error("Nome do pacote do app (GOOGLE_PLAY_PACKAGE_NAME) não configurado.");
  return p;
}

async function tokenAcesso(conta: ContaServico): Promise<string> {
  if (cacheToken && cacheToken.expira > Date.now() + 60_000) return cacheToken.valor;
  const res = await fetch(conta.token_uri ?? "https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: await jwtContaServico(conta),
    }),
  });
  if (!res.ok) throw new Error(`Google OAuth recusou a conta de serviço (${res.status}).`);
  const j = (await res.json()) as { access_token: string; expires_in: number };
  cacheToken = { valor: j.access_token, expira: Date.now() + j.expires_in * 1000 };
  return j.access_token;
}

// Formato mínimo de purchases.subscriptionsv2 usado aqui.
export type SubscriptionV2 = {
  subscriptionState?: string;
  acknowledgementState?: string;
  linkedPurchaseToken?: string;
  testPurchase?: object;
  lineItems?: {
    productId: string;
    expiryTime?: string;
    autoRenewingPlan?: { autoRenewEnabled?: boolean };
    offerPhase?: { freeTrial?: object };
  }[];
};

export async function consultarAssinatura(
  token: string,
  conta = lerContaServico(),
  pacote = nomePacote(),
) {
  const res = await fetch(
    `${API}/${encodeURIComponent(pacote)}/purchases/subscriptionsv2/tokens/${encodeURIComponent(token)}`,
    {
      headers: { Authorization: `Bearer ${await tokenAcesso(conta)}` },
    },
  );
  if (res.status === 404 || res.status === 410)
    throw new Error("Compra não encontrada no Google Play.");
  if (!res.ok) throw new Error(`Google Play respondeu ${res.status} ao consultar a assinatura.`);
  return (await res.json()) as SubscriptionV2;
}

export async function confirmarAssinatura(
  produtoId: string,
  token: string,
  conta = lerContaServico(),
  pacote = nomePacote(),
) {
  const res = await fetch(
    `${API}/${encodeURIComponent(pacote)}/purchases/subscriptions/${encodeURIComponent(produtoId)}/tokens/${encodeURIComponent(token)}:acknowledge`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${await tokenAcesso(conta)}`,
        "Content-Type": "application/json",
      },
      body: "{}",
    },
  );
  if (!res.ok) throw new Error(`Google Play não confirmou a compra (${res.status}).`);
}

const ESTADO: Record<string, StatusAssinatura> = {
  SUBSCRIPTION_STATE_ACTIVE: "ativa",
  SUBSCRIPTION_STATE_IN_GRACE_PERIOD: "carencia",
  SUBSCRIPTION_STATE_ON_HOLD: "suspensa",
  SUBSCRIPTION_STATE_PAUSED: "pausada",
  SUBSCRIPTION_STATE_CANCELED: "cancelada",
  SUBSCRIPTION_STATE_EXPIRED: "expirada",
  SUBSCRIPTION_STATE_PENDING: "pendente",
};

/** Converte a resposta do Google Play nos campos da tabela `assinaturas`. */
export function paraLinha(sub: SubscriptionV2): {
  plano: PlanoId;
  periodo: Periodo;
  produto_id: string;
  status: StatusAssinatura;
  expira_em: string | null;
  auto_renova: boolean;
  compra_teste: boolean;
} | null {
  const item = sub.lineItems?.find((l) => lerProdutoPlay(l.productId));
  const prod = item ? lerProdutoPlay(item.productId) : null;
  if (!item || !prod) return null;
  let status = ESTADO[sub.subscriptionState ?? ""] ?? "pendente";
  if (status === "ativa" && item.offerPhase?.freeTrial) status = "teste";
  return {
    plano: prod.plano,
    periodo: prod.periodo,
    produto_id: item.productId,
    status,
    expira_em: item.expiryTime ?? null,
    auto_renova: !!item.autoRenewingPlan?.autoRenewEnabled,
    compra_teste: !!sub.testPurchase,
  };
}
