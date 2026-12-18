import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { VitrinePlanos } from "@/components/VitrinePlanos";

export const Route = createFileRoute("/assinatura")({
  head: () => ({
    meta: [
      { title: "Assinatura — Aviário Pro" },
      {
        name: "description",
        content:
          "Planos Essencial, Profissional e Premium do Aviário Pro, com pagamento por Pix, boleto ou cartão recorrente.",
      },
    ],
  }),
  component: () => (
    <AppShell>
      <VitrinePlanos />
    </AppShell>
  ),
});
