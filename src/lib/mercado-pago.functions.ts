import { createServerFn } from "@tanstack/react-start";
import { ORDEM_PLANOS, type PlanoId } from "@/lib/planos";

/**
 * Pagamento pelo Mercado Pago (app por APK, fora da Play Store). O navegador só pede o
 * link de pagamento; quem libera ou corta é o servidor, consultando o Mercado Pago.
 */

type ComCodigo = { codigo: string };

function codigoValido(c: unknown): string {
  if (typeof c !== "string" || !c.trim() || c.length > 80)
    throw new Error("Código da granja inválido.");
  return c.trim().toUpperCase();
}

function planoValido(p: unknown): PlanoId {
  if (typeof p !== "string" || !ORDEM_PLANOS.includes(p as PlanoId))
    throw new Error("Plano inválido.");
  return p as PlanoId;
}

/** Granja do código, pelo mesmo acesso do app. */
async function granja(codigo: string) {
  const { clienteDaGranja } = await import("@/lib/assinatura.server");
  const farm = await clienteDaGranja(codigo).rpc("entrar_fazenda", { p_codigo: codigo });
  const row = farm.data?.[0];
  if (farm.error || !row?.id) throw new Error("Código da granja inválido.");
  return { id: row.id as string, nome: (row.nome as string) || "Granja" };
}

async function enderecoDoApp() {
  const fixo = process.env["APP_URL"];
  if (fixo) return fixo.replace(/\/+$/, "");
  const { getRequest } = await import("@tanstack/react-start/server");
  return new URL(getRequest().url).origin;
}

/**
 * Solicitação de pagamento manual por Pix.
 * A chave Pix é fornecida em conversa privada; nenhum CPF/chave fica exposto no site.
 * O acesso só deve ser liberado pelo administrador após conferir o crédito na conta.
 */
export const iniciarPagamento = createServerFn({ method: "POST" })
  .inputValidator((d: ComCodigo & { plano: PlanoId }) => ({
    codigo: codigoValido(d?.codigo),
    plano: planoValido(d?.plano),
  }))
  .handler(async ({ data }) => {
    const g = await granja(data.codigo);
    const { PLANOS } = await import("@/lib/planos");
    const plano = PLANOS[data.plano];
    const valor = plano.precoMensal.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
    const mensagem = [
      "Olá! Quero contratar o Agro Sítio SP.",
      `Plano: ${plano.nome}`,
      `Valor: ${valor} por 30 dias.`,
      `Granja: ${g.nome}`,
      `Código da granja: ${data.codigo}`,
      "Por favor, envie a chave Pix e as instruções. Enviarei o comprovante por aqui.",
    ].join("\n");
    return { url: `https://wa.me/5517997042834?text=${encodeURIComponent(mensagem)}` };
  });

/**
 * Volta do checkout: confere na hora (sem esperar o aviso automático) o pagamento ou a
 * assinatura informados pelo Mercado Pago na URL de retorno.
 */
export const conferirPagamento = createServerFn({ method: "POST" })
  .inputValidator((d: ComCodigo & { pagamentoId?: string; assinaturaId?: string }) => {
    const id = (v: unknown) =>
      typeof v === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(v) ? v : undefined;
    return {
      codigo: codigoValido(d?.codigo),
      pagamentoId: id(d?.pagamentoId),
      assinaturaId: id(d?.assinaturaId),
    };
  })
  .handler(async ({ data }) => {
    const sync = await import("@/lib/mercado-pago-sync.server");
    const g = await granja(data.codigo);
    const r = data.assinaturaId
      ? await sync.sincronizarCartao(data.assinaturaId)
      : data.pagamentoId
        ? await sync.sincronizarPagamento(data.pagamentoId)
        : null;
    // Só confirma pagamentos desta granja.
    if (r && r.fazendaId !== g.id) return { liberado: false };
    return { liberado: !!r?.aplicado || r?.motivo === "repetido" };
  });

/** Cancela a renovação automática no cartão; o acesso continua até o fim do mês pago. */
export const cancelarCartao = createServerFn({ method: "POST" })
  .inputValidator((d: ComCodigo) => ({ codigo: codigoValido(d?.codigo) }))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const mp = await import("@/lib/mercado-pago.server");
    const sync = await import("@/lib/mercado-pago-sync.server");
    const g = await granja(data.codigo);
    const { data: a } = await supabaseAdmin
      .from("assinaturas")
      .select("purchase_token")
      .eq("fazenda_id", g.id)
      .maybeSingle();
    const id = a?.purchase_token?.startsWith("mp:") ? a.purchase_token.slice(3) : null;
    if (!id) throw new Error("Esta granja não tem assinatura no cartão.");
    await mp.cancelarAssinaturaMp(id);
    await sync.sincronizarCartao(id);
    return { ok: true };
  });
