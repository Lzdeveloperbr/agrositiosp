/**
 * Aplica na tabela `assinaturas` o que a API do Mercado Pago diz (aviso automático ou
 * volta do checkout). Grava só com o service role; a granja apenas lê.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Database } from "@/integrations/supabase/types";
import {
  cancelarAssinaturaMp,
  consultarAssinaturaMp,
  consultarPagamentoMp,
  lerReferencia,
  linhaDoCartao,
  valorCobrePlano,
  vencimentoAposPagamento,
} from "@/lib/mercado-pago.server";

type Linha = Database["public"]["Tables"]["assinaturas"]["Row"];
type Insert = Database["public"]["Tables"]["assinaturas"]["Insert"];

/** O vencimento mais distante (dias já pagos por Pix não se perdem ao assinar no cartão). */
function maisTarde(a: string | null, b: string | null | undefined) {
  if (!a) return b ?? null;
  if (!b) return a;
  return new Date(a).getTime() >= new Date(b).getTime() ? a : b;
}

export const tokenCartao = (preapprovalId: string) => `mp:${preapprovalId}`;

async function linhaDaGranja(fazendaId: string): Promise<Linha | null> {
  const { data, error } = await supabaseAdmin
    .from("assinaturas")
    .select("*")
    .eq("fazenda_id", fazendaId)
    .maybeSingle();
  if (error) throw new Error("Não foi possível ler a assinatura da granja.");
  return data;
}

async function gravar(linha: Insert) {
  const { error } = await supabaseAdmin
    .from("assinaturas")
    .upsert({ ...linha, atualizado_em: new Date().toISOString() }, { onConflict: "fazenda_id" });
  if (error) throw new Error("Não foi possível registrar a assinatura.");
}

export type Resultado = { fazendaId: string; aplicado: boolean; motivo?: string };

/** Assinatura no cartão: autorizada, pausada (falta de pagamento) ou cancelada. */
export async function sincronizarCartao(preapprovalId: string): Promise<Resultado | null> {
  const p = await consultarAssinaturaMp(preapprovalId);
  const linha = linhaDoCartao(p);
  if (!linha) return null;
  const { fazendaId, plano } = linha;
  // Checkout aberto e não concluído não mexe no acesso (nem no teste grátis).
  if (linha.status === "pendente") return { fazendaId, aplicado: false, motivo: "pendente" };

  const atual = await linhaDaGranja(fazendaId);
  const token = tokenCartao(p.id);
  const outroCartao = atual?.purchase_token?.startsWith("mp:") && atual.purchase_token !== token;
  if (outroCartao) {
    // Uma assinatura antiga da mesma granja não derruba a nova.
    if (linha.status !== "ativa") return { fazendaId, aplicado: false, motivo: "antiga" };
    // Troca de plano no cartão: cancela a anterior para não cobrar duas vezes.
    try {
      await cancelarAssinaturaMp(atual!.purchase_token!.slice(3));
    } catch (e) {
      console.error("Não cancelou a assinatura anterior", e);
    }
  }
  if (atual?.origem === "cortesia" && linha.status !== "ativa")
    return { fazendaId, aplicado: false, motivo: "cortesia" };

  await gravar({
    fazenda_id: fazendaId,
    origem: "mercado_pago",
    plano,
    periodo: "mensal",
    status: linha.status,
    auto_renova: linha.auto_renova,
    produto_id: `aviario_${plano}_mensal`,
    purchase_token: token,
    expira_em:
      linha.expira_em === undefined
        ? (atual?.expira_em ?? null)
        : maisTarde(linha.expira_em, atual?.expira_em),
    teste_usado: true,
  });
  return { fazendaId, aplicado: true };
}

/** Pagamento: Pix/boleto de 1 mês soma 30 dias; cobrança do cartão só entra no histórico. */
export async function sincronizarPagamento(paymentId: string): Promise<Resultado | null> {
  const pg = await consultarPagamentoMp(paymentId);
  const ref = lerReferencia(pg.external_reference);
  if (!ref || pg.status !== "approved")
    return ref ? { fazendaId: ref.fazendaId, aplicado: false, motivo: pg.status } : null;
  if (!valorCobrePlano(pg.transaction_amount, ref.plano))
    return { fazendaId: ref.fazendaId, aplicado: false, motivo: "valor" };

  const mes = ref.tipo === "mes" && pg.operation_type !== "recurring_payment";
  const atual = await linhaDaGranja(ref.fazendaId);
  const liberaAte = mes ? vencimentoAposPagamento(atual?.expira_em) : null;

  // O id do pagamento é a chave: o mesmo aviso repetido não soma 30 dias de novo.
  const { error } = await supabaseAdmin.from("assinatura_pagamentos").insert({
    id: String(pg.id),
    fazenda_id: ref.fazendaId,
    plano: ref.plano,
    valor: pg.transaction_amount ?? 0,
    meio: mes ? (pg.payment_type_id ?? "pix") : "cartao",
    pago_em: pg.date_approved ?? new Date().toISOString(),
    libera_ate: liberaAte,
  });
  if (error?.code === "23505")
    return { fazendaId: ref.fazendaId, aplicado: false, motivo: "repetido" };
  if (error) throw new Error("Não foi possível registrar o pagamento.");
  if (!mes) return { fazendaId: ref.fazendaId, aplicado: true };

  // Se havia cartão ativo, o mês avulso não deve ser apagado pelo próximo aviso do cartão.
  const cartaoAtivo = atual?.purchase_token?.startsWith("mp:") && atual.auto_renova;
  await gravar({
    fazenda_id: ref.fazendaId,
    origem: "mercado_pago",
    plano: ref.plano,
    periodo: "mensal",
    status: "ativa",
    auto_renova: cartaoAtivo ? true : false,
    produto_id: `aviario_${ref.plano}_mensal`,
    purchase_token: cartaoAtivo ? atual!.purchase_token : null,
    expira_em: liberaAte,
    teste_usado: true,
  });
  return { fazendaId: ref.fazendaId, aplicado: true };
}
