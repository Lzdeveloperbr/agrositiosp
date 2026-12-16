import { createFileRoute } from "@tanstack/react-router";\nimport { avisoMercadoPagoAutenticado } from "@/lib/mercado-pago.server";

/**
 * Avisos automáticos (webhooks) do Mercado Pago. Configure no painel do Mercado Pago
 * (Suas integrações → Webhooks) a URL https://SEU_DOMINIO/api/public/mercado-pago com os
 * eventos "Pagamentos" e "Planos e assinaturas". O aviso só diz QUAL pagamento mudou: o
 * servidor consulta o Mercado Pago com o token do dono antes de liberar ou cortar.
 */
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

export const Route = createFileRoute("/api/public/mercado-pago")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const url = new URL(request.url);
        const corpo = (await request.json().catch(() => null)) as {
          type?: string;
          topic?: string;
          data?: { id?: string | number };
        } | null;
        const tipo =
          corpo?.type ??
          corpo?.topic ??
          url.searchParams.get("type") ??
          url.searchParams.get("topic") ??
          "";
        const id = String(
          url.searchParams.get("data.id") ?? corpo?.data?.id ?? url.searchParams.get("id") ?? "",
        );
        if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) return json({ ok: true, ignorado: true });

        const mp = await import("@/lib/mercado-pago.server");
        const segredo = process.env["MERCADO_PAGO_WEBHOOK_SECRET"];
        const xSignature = request.headers.get("x-signature");
        if (
          !avisoMercadoPagoAutenticado({
            segredo,
            xSignature,
            xRequestId: request.headers.get("x-request-id"),
            dataId: url.searchParams.get("data.id"),
          })
        )
          return json({ ok: false }, 401);

        const sync = await import("@/lib/mercado-pago-sync.server");
        try {
          if (tipo === "payment") await sync.sincronizarPagamento(id);
          else if (tipo === "subscription_preapproval" || tipo === "preapproval")
            await sync.sincronizarCartao(id);
          else if (tipo === "subscription_authorized_payment") {
            const cobranca = await mp.consultarCobrancaMp(id);
            if (cobranca.preapproval_id) await sync.sincronizarCartao(cobranca.preapproval_id);
          } else return json({ ok: true, ignorado: true });
          return json({ ok: true });
        } catch (e) {
          console.error("Aviso do Mercado Pago", tipo, e);
          // 500: o Mercado Pago tenta de novo mais tarde.
          return json({ ok: false }, 500);
        }
      },
    },
  },
});
