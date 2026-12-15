import { createServerFn } from "@tanstack/react-start";
import { DIAS_TESTE_GRATIS, ORDEM_PLANOS, type PlanoId } from "@/lib/planos";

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

/** Teste grátis de 7 dias, uma vez por granja, sem pedir pagamento. */
export const comecarTesteGratis = createServerFn({ method: "POST" })
  .inputValidator((d: ComCodigo & { plano: PlanoId }) => ({
    codigo: codigoValido(d?.codigo),
    plano: planoValido(d?.plano),
  }))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const g = await granja(data.codigo);
    const { data: existe } = await supabaseAdmin
      .from("assinaturas")
      .select("id")
      .eq("fazenda_id", g.id)
      .maybeSingle();
    if (existe) throw new Error("O teste grátis desta granja já foi usado. Escolha um plano.");
    const expira = new Date(Date.now() + DIAS_TESTE_GRATIS * 86_400_000).toISOString();
    const { error } = await supabaseAdmin.from("assinaturas").insert({
      fazenda_id: g.id,
      plano: data.plano,
      periodo: "mensal",
      status: "teste",
      origem: "mercado_pago",
      expira_em: expira,
      teste_usado: true,
    });
    if (error?.code === "23505")
      throw new Error("O teste grátis desta granja já foi usado. Escolha um plano.");
    if (error) {
      console.error("comecarTesteGratis", error);
      throw new Error("Não foi possível começar o teste agora. Tente de novo em instantes.");
    }
    return { expiraEm: expira };
  });

export type MeioPagamento = "pix" | "cartao";

/** Cria o link de pagamento no Mercado Pago e devolve para o app abrir. */
export const iniciarPagamento = createServerFn({ method: "POST" })
  .inputValidator((d: ComCodigo & { plano: PlanoId; meio: MeioPagamento; email?: string }) => {
    const meio = d?.meio === "cartao" ? "cartao" : d?.meio === "pix" ? "pix" : null;
    if (!meio) throw new Error("Forma de pagamento inválida.");
    const email = typeof d.email === "string" ? d.email.trim().toLowerCase() : "";
    if (meio === "cartao" && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email))
      throw new Error("Informe um e-mail válido para a assinatura no cartão.");
    return { codigo: codigoValido(d.codigo), plano: planoValido(d.plano), meio, email };
  })
  .handler(async ({ data }) => {
    const mp = await import("@/lib/mercado-pago.server");
    const g = await granja(data.codigo);
    const app = await enderecoDoApp();
    const voltarPara = `${app}/assinatura?mp=retorno`;
    const ref = { fazendaId: g.id, plano: data.plano };
    if (data.meio === "cartao") {
      const r = await mp.criarAssinaturaCartao({
        ref,
        email: data.email,
        nomeGranja: g.nome,
        voltarPara,
      });
      if (!r.init_point) throw new Error("O Mercado Pago não devolveu o link de pagamento.");
      return { url: r.init_point };
    }
    const r = await mp.criarPagamentoMes({
      ref,
      nomeGranja: g.nome,
      voltarPara,
      avisarEm: `${app}/api/public/mercado-pago`,
    });
    return { url: r.init_point };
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
