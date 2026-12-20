import { createFileRoute, redirect } from "@tanstack/react-router";

/** O Aviário Pro é gratuito: links antigos para a tela de planos levam à central. */
export const Route = createFileRoute("/assinatura")({
  beforeLoad: () => {
    throw redirect({ to: "/", replace: true });
  },
});
