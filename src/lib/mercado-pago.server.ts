/**
 * Cobrança pelo Mercado Pago, para o app distribuído por APK (fora da Play Store).
 * - Cartão: assinatura mensal (preapproval) que o Mercado Pago cobra sozinho todo mês.
 * - Pix ou boleto: pagamento de 1 mês (Checkout Pro); cada pagamento aprovado soma 30 dias.
 * O estado vem sempre da API do Mercado Pago (com o token do dono), nunca do navegador.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { PLANOS, type PlanoId } from "@/lib/planos";

const API = "https://api.mercadopago.com";
const DIA_MS = 86_400_000;
/** Dias de tolerância depois da data de cobrança do cartão (o Mercado Pago tenta de novo). */
export const TOLERANCIA_CARTAO_DIAS = 3;
export const DIAS_POR_PAGAMENTO = 30;

function token() {
  const t = process.env["MERCADO_PAGO_ACCESS_TOKEN"];
  if (!t) throw new Error("Pagamento ainda não configurado. Fale com o suporte do Aviário Pro.");
  return t;
}

/** Mensagem para quem está pagando, sem expor o token; o detalhe do Mercado Pago ajuda o suporte. */
export function erroMp(status: number, detalhe?: string) {
  if (status === 401 || status === 403)
    return "Pagamento mal configurado: o Mercado Pago recusou a chave do app. Fale com o suporte do Aviário Pro.";
  if (status >= 500 || status === 429)
    return "O Mercado Pago não respondeu. Tente de novo em instantes.";
  const d = (detalhe ?? "").replace(/\s+/g, " ").trim().slice(0, 160);
  return `O Mercado Pago recusou o pedido (${status}${d ? `: ${d}` : ""}). Fale com o suporte do Aviário Pro.`;
}

async function mp<T>(caminho: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token()}`);
  headers.set("Content-Type", "application/json");
  if (init.method && init.method !== "GET" && !headers.has("X-Idempotency-Key"))
    headers.set("X-Idempotency-Key", crypto.randomUUID());
  const r = await fetch(`${API}${caminho}`, { ...init, headers });
  const corpo = (await r.json().catch(() => ({}))) as T & { message?: string };
  if (!r.ok) {
    console.error("Mercado Pago", r.status, caminho, corpo?.message);
    throw new Error(erroMp(r.status, corpo?.message));
  }
  return corpo;
}

// ---------- Referência que liga o pagamento à granja ----------

export type Referencia = { fazendaId: string; plano: PlanoId };

/** "mes": pagamento avulso de 1 mês (Pix/boleto); "cartao": assinatura que renova sozinha. */
export type TipoCobranca = "cartao" | "mes";

export const montarReferencia = (r: Referencia, tipo: TipoCobranca) =>
  `${r.fazendaId}:${r.plano}${tipo === "mes" ? ":mes" : ""}`;

export function lerReferencia(
  ref: string | null | undefined,
): (Referencia & { tipo: TipoCobranca }) | null {
  const m = /^([0-9a-f-]{36}):(essencial|profissional|premium)(:mes)?$/i.exec(ref ?? "");
  return m
    ? {
        fazendaId: m[1].toLowerCase(),
        plano: m[2].toLowerCase() as PlanoId,
        tipo: m[3] ? "mes" : "cartao",
      }
    : null;
}

// ---------- Cartão: assinatura mensal ----------

export type Preapproval = {
  id: string;
  status: "pending" | "authorized" | "paused" | "cancelled" | string;
  external_reference?: string | null;
  next_payment_date?: string | null;
  init_point?: string;
  auto_recurring?: { transaction_amount?: number };
};

export async function criarAssinaturaCartao(o: {
  ref: Referencia;
  email: string;
  nomeGranja: string;
  voltarPara: string;
}) {
  const p = PLANOS[o.ref.plano];
  return mp<Preapproval>("/preapproval", {
    method: "POST",
    body: JSON.stringify({
      reason: `Aviário Pro ${p.nome} - ${o.nomeGranja}`.slice(0, 120),
      external_reference: montarReferencia(o.ref, "cartao"),
      payer_email: o.email,
      back_url: o.voltarPara,
      status: "pending",
      auto_recurring: {
        frequency: 1,
        frequency_type: "months",
        transaction_amount: p.precoMensal,
        currency_id: "BRL",
      },
    }),
  });
}

export const consultarAssinaturaMp = (id: string) =>
  mp<Preapproval>(`/preapproval/${encodeURIComponent(id)}`);

export const cancelarAssinaturaMp = (id: string) =>
  mp<Preapproval>(`/preapproval/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify({ status: "cancelled" }),
  });

/** Cobrança mensal de uma assinatura (aviso "subscription_authorized_payment"). */
export const consultarCobrancaMp = (id: string) =>
  mp<{ preapproval_id?: string }>(`/authorized_payments/${encodeURIComponent(id)}`);

export type LinhaMp = {
  plano: PlanoId;
  status: "ativa" | "suspensa" | "cancelada" | "pendente";
  auto_renova: boolean;
  /** undefined: mantém o vencimento já gravado (cancelada continua até o fim do período pago). */
  expira_em?: string | null;
};

/** Estado da assinatura no cartão → linha da tabela `assinaturas`. */
export function linhaDoCartao(p: Preapproval): (LinhaMp & Referencia) | null {
  const lido = lerReferencia(p.external_reference);
  if (!lido || lido.tipo !== "cartao") return null;
  const ref: Referencia = { fazendaId: lido.fazendaId, plano: lido.plano };
  const proxima = p.next_payment_date ? new Date(p.next_payment_date) : null;
  const vence =
    proxima && !Number.isNaN(proxima.getTime())
      ? new Date(proxima.getTime() + TOLERANCIA_CARTAO_DIAS * DIA_MS).toISOString()
      : undefined;
  switch (p.status) {
    case "authorized":
      return { ...ref, status: "ativa", auto_renova: true, expira_em: vence };
    case "paused":
      return { ...ref, status: "suspensa", auto_renova: false, expira_em: undefined };
    case "cancelled":
      return { ...ref, status: "cancelada", auto_renova: false, expira_em: undefined };
    default:
      return { ...ref, status: "pendente", auto_renova: false, expira_em: undefined };
  }
}

// ---------- Pix ou boleto: 1 mês por pagamento ----------

export async function criarPagamentoMes(o: {
  ref: Referencia;
  nomeGranja: string;
  voltarPara: string;
  avisarEm: string;
}) {
  const p = PLANOS[o.ref.plano];
  return mp<{ id: string; init_point: string }>("/checkout/preferences", {
    method: "POST",
    body: JSON.stringify({
      items: [
        {
          id: `aviario_${o.ref.plano}_mensal`,
          title: `Aviário Pro ${p.nome} - 1 mês`,
          description: `Granja ${o.nomeGranja}`.slice(0, 250),
          quantity: 1,
          unit_price: p.precoMensal,
          currency_id: "BRL",
        },
      ],
      external_reference: montarReferencia(o.ref, "mes"),
      back_urls: { success: o.voltarPara, pending: o.voltarPara, failure: o.voltarPara },
      auto_return: "approved",
      notification_url: o.avisarEm,
      statement_descriptor: "AVIARIOPRO",
      payment_methods: { installments: 1 },
    }),
  });
}

export type PagamentoMp = {
  id: number | string;
  status: string;
  external_reference?: string | null;
  transaction_amount?: number;
  payment_type_id?: string;
  date_approved?: string | null;
  /** "recurring_payment" nas cobranças mensais da assinatura no cartão. */
  operation_type?: string;
};

export const consultarPagamentoMp = (id: string) =>
  mp<PagamentoMp>(`/v1/payments/${encodeURIComponent(id)}`);

/** Novo vencimento depois de um pagamento de 1 mês: soma 30 dias ao que ainda resta. */
export function vencimentoAposPagamento(atual: string | null | undefined, agora = new Date()) {
  const base = Math.max(agora.getTime(), atual ? new Date(atual).getTime() || 0 : 0);
  return new Date(base + DIAS_POR_PAGAMENTO * DIA_MS).toISOString();
}

/** Valor pago cobre o plano? (centavos, para não errar por arredondamento). */
export const valorCobrePlano = (valor: number | undefined, plano: PlanoId) =>
  Math.round((valor ?? 0) * 100) >= Math.round(PLANOS[plano].precoMensal * 100);

// ---------- Aviso (webhook) ----------

/**
 * Confere a assinatura secreta do aviso (cabeçalho x-signature), quando configurada no
 * painel do Mercado Pago. Mesmo sem ela, o servidor só confia no que consulta na API.
 */
export function assinaturaAvisoValida(o: {
  segredo: string;
  xSignature: string | null;
  xRequestId: string | null;
  dataId: string | null;
}) {
  if (!o.xSignature) return false;
  const partes = Object.fromEntries(
    o.xSignature.split(",").map((p) => p.trim().split("=", 2) as [string, string]),
  );
  const ts = partes["ts"];
  const v1 = partes["v1"];
  if (!ts || !v1) return false;
  let manifesto = "";
  if (o.dataId)
    manifesto += `id:${/^[a-z0-9]+$/i.test(o.dataId) ? o.dataId.toLowerCase() : o.dataId};`;
  if (o.xRequestId) manifesto += `request-id:${o.xRequestId};`;
  manifesto += `ts:${ts};`;
  const esperado = createHmac("sha256", o.segredo).update(manifesto).digest("hex");
  const a = Buffer.from(esperado);
  const b = Buffer.from(v1);
  return a.length === b.length && timingSafeEqual(a, b);
}


/**
 * Se o segredo de webhook estiver configurado, a assinatura passa a ser obrigatória.
 * Sem segredo configurado, mantém o modo de compatibilidade: o servidor ainda consulta
 * o estado diretamente na API autenticada do Mercado Pago antes de alterar qualquer plano.
 */
export function avisoMercadoPagoAutenticado(o: {
  segredo: string | undefined;
  xSignature: string | null;
  xRequestId: string | null;
  dataId: string | null;
}) {
  if (!o.segredo) return true;
  return assinaturaAvisoValida({
    segredo: o.segredo,
    xSignature: o.xSignature,
    xRequestId: o.xRequestId,
    dataId: o.dataId,
  });
}
