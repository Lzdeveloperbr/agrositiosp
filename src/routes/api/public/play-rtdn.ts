import { createFileRoute } from "@tanstack/react-router";
import { timingSafeEqual } from "node:crypto";

/**
 * Notificações em tempo real do Google Play (RTDN), entregues pelo Google Cloud Pub/Sub
 * em modo push. Configure a assinatura push para:
 *   https://SEU_DOMINIO/api/public/play-rtdn?token=VALOR_DE_PLAY_RTDN_TOKEN
 * A cada renovação, cancelamento, carência, suspensão ou expiração, o servidor consulta
 * o estado real no Google Play e atualiza a granja dona da compra.
 */
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

function tokenValido(recebido: string, esperado: string) {
  const a = Buffer.from(recebido);
  const b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

type Notificacao = {
  packageName?: string;
  subscriptionNotification?: {
    purchaseToken?: string;
    subscriptionId?: string;
    notificationType?: number;
  };
  testNotification?: object;
};

export const Route = createFileRoute("/api/public/play-rtdn")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const esperado = process.env["PLAY_RTDN_TOKEN"];
        if (!esperado) return json({ ok: false }, 503);
        const recebido = new URL(request.url).searchParams.get("token") ?? "";
        if (!tokenValido(recebido, esperado)) return json({ ok: false }, 401);

        const corpo = (await request.json().catch(() => null)) as {
          message?: { data?: string };
        } | null;
        let n: Notificacao | null = null;
        try {
          n = corpo?.message?.data ? (JSON.parse(atob(corpo.message.data)) as Notificacao) : null;
        } catch {
          n = null;
        }
        // Mensagem de teste do Play Console ou formato desconhecido: confirma para o Pub/Sub não reenviar.
        const token = n?.subscriptionNotification?.purchaseToken;
        if (!token) return json({ ok: true, ignorado: true });

        const { consultarAssinatura, paraLinha } = await import("@/lib/google-play.server");
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        try {
          const sub = await consultarAssinatura(token);
          const linha = paraLinha(sub);
          if (!linha) return json({ ok: true, ignorado: true });
          // Troca de plano (upgrade/downgrade): o Google emite novo token ligado ao anterior.
          const tokens = [token, sub.linkedPurchaseToken].filter(Boolean) as string[];
          const { data: atual } = await supabaseAdmin
            .from("assinaturas")
            .select("id, purchase_token")
            .in("purchase_token", tokens)
            .maybeSingle();
          if (!atual) return json({ ok: true, semGranja: true }); // compra ainda não confirmada pelo app
          await supabaseAdmin
            .from("assinaturas")
            .update({ ...linha, purchase_token: token, atualizado_em: new Date().toISOString() })
            .eq("id", atual.id);
          return json({ ok: true });
        } catch (e) {
          console.error("RTDN Google Play", e instanceof Error ? e.message : e);
          return json({ ok: false }, 500); // o Pub/Sub tenta de novo
        }
      },
    },
  },
});
