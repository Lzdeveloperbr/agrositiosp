import { createServerFn } from "@tanstack/react-start";
import { lerProdutoPlay } from "@/lib/planos";

export type ConfirmarCompraInput = { codigo: string; produtoId: string; purchaseToken: string };

/**
 * Chamado pelo app logo depois da compra no Google Play: confere a compra na API do
 * Google, liga a assinatura à granja e confirma (acknowledge) a compra. Sem confirmação
 * o Google estorna em 3 dias.
 */
export const confirmarCompraPlay = createServerFn({ method: "POST" })
  .inputValidator((d: ConfirmarCompraInput) => {
    if (!d || typeof d.codigo !== "string" || !d.codigo.trim() || d.codigo.length > 80)
      throw new Error("Código da granja inválido.");
    if (typeof d.produtoId !== "string" || !lerProdutoPlay(d.produtoId))
      throw new Error("Plano inválido.");
    if (
      typeof d.purchaseToken !== "string" ||
      d.purchaseToken.length < 10 ||
      d.purchaseToken.length > 4096
    )
      throw new Error("Compra inválida.");
    return {
      codigo: d.codigo.trim().toUpperCase(),
      produtoId: d.produtoId,
      purchaseToken: d.purchaseToken,
    };
  })
  .handler(async ({ data }) => {
    const { consultarAssinatura, confirmarAssinatura, paraLinha } =
      await import("@/lib/google-play.server");
    const { clienteDaGranja } = await import("@/lib/assinatura.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Granja do código (o mesmo acesso usado pelo app).
    const farm = await clienteDaGranja(data.codigo).rpc("entrar_fazenda", {
      p_codigo: data.codigo,
    });
    const fazendaId = farm.data?.[0]?.id;
    if (farm.error || !fazendaId) throw new Error("Código da granja inválido.");

    const sub = await consultarAssinatura(data.purchaseToken);
    const linha = paraLinha(sub);
    if (!linha || linha.produto_id !== data.produtoId)
      throw new Error("A compra não corresponde ao plano escolhido.");

    // Uma compra só vale para uma granja.
    const { data: dono } = await supabaseAdmin
      .from("assinaturas")
      .select("fazenda_id")
      .eq("purchase_token", data.purchaseToken)
      .maybeSingle();
    if (dono && dono.fazenda_id !== fazendaId)
      throw new Error("Esta compra já está ligada a outra granja.");

    const { data: salvo, error } = await supabaseAdmin
      .from("assinaturas")
      .upsert(
        {
          fazenda_id: fazendaId,
          origem: "google_play",
          purchase_token: data.purchaseToken,
          ...linha,
          atualizado_em: new Date().toISOString(),
        },
        { onConflict: "fazenda_id" },
      )
      .select("*")
      .single();
    if (error) throw new Error("Não foi possível registrar a assinatura. Tente de novo.");

    if (sub.acknowledgementState === "ACKNOWLEDGEMENT_STATE_PENDING")
      await confirmarAssinatura(data.produtoId, data.purchaseToken);
    return { plano: salvo.plano, status: salvo.status, expiraEm: salvo.expira_em };
  });
