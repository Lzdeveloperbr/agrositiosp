import { createServerFn } from "@tanstack/react-start";

export type ExcluirGranjaInput = { codigo: string; confirmacao: string };

/**
 * Exclui a granja e todos os dados (tabelas e fotos). A função do banco confere o código
 * e o NOME digitado e apaga tudo numa transação; depois o servidor remove as fotos.
 */
export const excluirGranja = createServerFn({ method: "POST" })
  .inputValidator((d: ExcluirGranjaInput) => {
    if (!d || typeof d.codigo !== "string" || !d.codigo.trim() || d.codigo.length > 80)
      throw new Error("Código da granja inválido.");
    if (typeof d.confirmacao !== "string" || !d.confirmacao.trim() || d.confirmacao.length > 200)
      throw new Error("Digite o nome da granja para confirmar.");
    return { codigo: d.codigo.trim().toUpperCase(), confirmacao: d.confirmacao.trim() };
  })
  .handler(async ({ data }) => {
    const { clienteDaGranja } = await import("@/lib/assinatura.server");
    // Assinatura no cartão (Mercado Pago), lida antes de apagar: é cancelada depois.
    const assinatura = await clienteDaGranja(data.codigo)
      .from("assinaturas")
      .select("purchase_token, auto_renova")
      .maybeSingle();
    const cartao =
      assinatura.data?.auto_renova && assinatura.data.purchase_token?.startsWith("mp:")
        ? assinatura.data.purchase_token.slice(3)
        : null;
    const { data: id, error } = await clienteDaGranja(data.codigo).rpc("excluir_fazenda", {
      p_codigo: data.codigo,
      p_confirmacao: data.confirmacao,
    });
    if (error) {
      if (/confirmacao_invalida/.test(error.message))
        throw new Error("O nome digitado não confere com o nome da granja.");
      if (/granja_nao_encontrada/.test(error.message)) throw new Error("Granja não encontrada.");
      throw new Error("Não foi possível excluir a granja agora. Nada foi apagado; tente de novo.");
    }

    // Sem granja, não há o que cobrar: cancela a renovação no cartão.
    let cobrancaCancelada = false;
    if (cartao) {
      try {
        const { cancelarAssinaturaMp } = await import("@/lib/mercado-pago.server");
        await cancelarAssinaturaMp(cartao);
        cobrancaCancelada = true;
      } catch (e) {
        console.error("Cancelamento no Mercado Pago após excluir granja", e);
      }
    }

    // Fotos da granja ficam na pasta <id da granja>/ do armazenamento "fotos".
    let fotosRemovidas = 0;
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      for (let i = 0; i < 50; i++) {
        const { data: lista } = await supabaseAdmin.storage.from("fotos").list(id, { limit: 1000 });
        if (!lista?.length) break;
        const caminhos = lista.map((f) => `${id}/${f.name}`);
        const { error: e } = await supabaseAdmin.storage.from("fotos").remove(caminhos);
        if (e) break;
        fotosRemovidas += caminhos.length;
      }
    } catch (e) {
      console.error("Exclusão de fotos da granja", e instanceof Error ? e.message : e);
    }
    return { ok: true as const, fotosRemovidas, cobrancaCancelada, tinhaCartao: !!cartao };
  });
