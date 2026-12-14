/**
 * Cobrança do Google Play dentro do app Android (Trusted Web Activity).
 * Usa a Digital Goods API + Payment Request, que o Chrome libera quando o site roda
 * empacotado como app da Play Store. No navegador comum essas APIs não existem.
 */
import { TODOS_PRODUTOS_PLAY } from "@/lib/planos";

const PLAY_BILLING = "https://play.google.com/billing";

/** Pacote Android do app na Play Store (definitivo depois do primeiro envio). */
export const PACOTE_ANDROID = "br.com.aviariopro.app";
export const LINK_PLAY_STORE = `https://play.google.com/store/apps/details?id=${PACOTE_ANDROID}`;
export const linkGerenciarAssinatura = (produtoId?: string | null) =>
  `https://play.google.com/store/account/subscriptions?package=${PACOTE_ANDROID}${produtoId ? `&sku=${produtoId}` : ""}`;

type ItemDetalhe = { itemId: string; title: string; price: { currency: string; value: string } };
type CompraPlay = { itemId: string; purchaseToken: string };
type DigitalGoodsService = {
  getDetails(ids: string[]): Promise<ItemDetalhe[]>;
  listPurchases(): Promise<CompraPlay[]>;
};
type JanelaComDG = Window & {
  getDigitalGoodsService?: (metodo: string) => Promise<DigitalGoodsService>;
};

let servico: Promise<DigitalGoodsService | null> | null = null;

/** Serviço de cobrança do Play, ou null fora do app Android. */
export function servicoPlay(): Promise<DigitalGoodsService | null> {
  if (servico) return servico;
  const w = typeof window !== "undefined" ? (window as JanelaComDG) : null;
  servico = !w?.getDigitalGoodsService
    ? Promise.resolve(null)
    : w.getDigitalGoodsService(PLAY_BILLING).catch(() => null);
  return servico;
}

/** Preços reais da loja (moeda e impostos do usuário), por ID de produto. */
export async function precosDaLoja(): Promise<Record<string, string>> {
  const s = await servicoPlay();
  if (!s) return {};
  try {
    const itens = await s.getDetails(TODOS_PRODUTOS_PLAY);
    return Object.fromEntries(
      itens.map((i) => [
        i.itemId,
        Number(i.price.value).toLocaleString("pt-BR", {
          style: "currency",
          currency: i.price.currency,
        }),
      ]),
    );
  } catch {
    return {};
  }
}

/** Abre a tela de pagamento do Google Play e devolve o token da compra. */
export async function comprarNoPlay(produtoId: string): Promise<string> {
  const pedido = new PaymentRequest(
    [{ supportedMethods: PLAY_BILLING, data: { sku: produtoId } }],
    {
      total: { label: "Total", amount: { currency: "BRL", value: "0" } },
    },
  );
  const resposta = await pedido.show();
  const token = (resposta.details as { purchaseToken?: string } | undefined)?.purchaseToken;
  await resposta.complete(token ? "success" : "fail");
  if (!token) throw new Error("O Google Play não devolveu a compra.");
  return token;
}

/** Compras ativas desta conta Google (para "Restaurar assinatura"). */
export async function comprasAtivas(): Promise<CompraPlay[]> {
  const s = await servicoPlay();
  if (!s) return [];
  try {
    return (await s.listPurchases()).filter((c) => TODOS_PRODUTOS_PLAY.includes(c.itemId));
  } catch {
    return [];
  }
}
