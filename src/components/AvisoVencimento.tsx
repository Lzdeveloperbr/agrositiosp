import { Link, useRouterState } from "@tanstack/react-router";
import { CalendarClock } from "lucide-react";
import { useAssinatura } from "@/lib/cloud/assinatura";
import { diasParaVencer, PLANOS } from "@/lib/planos";

/**
 * Lembrete de vencimento: teste grátis acabando ou mês pago por Pix/boleto perto de vencer
 * (no cartão o Mercado Pago cobra sozinho). Quando vence, o app corta o acesso.
 */
export function AvisoVencimento() {
  const { assinatura } = useAssinatura();
  const rota = useRouterState({ select: (s) => s.location.pathname });
  const dias = diasParaVencer(assinatura);
  if (!assinatura || dias === null || dias > 5 || rota === "/assinatura") return null;
  if (assinatura.origem === "cortesia" || assinatura.autoRenova) return null;
  if (assinatura.status !== "ativa" && assinatura.status !== "teste") return null;

  const quando = dias <= 0 ? "hoje" : dias === 1 ? "amanhã" : `em ${dias} dias`;
  const texto =
    assinatura.status === "teste"
      ? `Seu teste grátis termina ${quando}. Escolha um plano para não perder o acesso.`
      : `Sua mensalidade do plano ${PLANOS[assinatura.plano].nome} vence ${quando}.`;
  return (
    <Link
      to="/assinatura"
      className="mb-3 flex items-center gap-3 rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm font-medium"
    >
      <CalendarClock className="h-5 w-5 shrink-0 text-warning" />
      <span className="flex-1">{texto}</span>
      <span className="shrink-0 font-bold text-primary">Pagar</span>
    </Link>
  );
}
