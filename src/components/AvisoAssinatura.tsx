import { useState } from "react";
import { Check, Download, Loader2, LogOut, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useFazenda } from "@/lib/cloud/fazenda";
import { baixarCopiaGranja } from "@/lib/exportar-granja";
import { brl, DIAS_TESTE_GRATIS, PLANOS } from "@/lib/planos";
import logoUrl from "@/assets/logo-aviario-pro.webp";

/** Aviso para quem já usava o app de graça: agora o acesso é por mensalidade. */
export function AvisoAssinatura({ onVerPlanos }: { onVerPlanos: () => void }) {
  const { client, fazendaId, fazendaNome, codigo, operador, sair } = useFazenda();
  const [baixando, setBaixando] = useState(false);
  const nome = operador?.split(" ")[0];

  async function baixar() {
    if (!fazendaId) return;
    setBaixando(true);
    try {
      await baixarCopiaGranja(client, { id: fazendaId, nome: fazendaNome, codigo });
      toast.success("Cópia dos dados baixada");
    } finally {
      setBaixando(false);
    }
  }

  const itens = [
    "Seus lotes, lançamentos e histórico continuam guardados. Nada foi apagado.",
    `${DIAS_TESTE_GRATIS} dias grátis para experimentar qualquer plano.`,
    `Planos a partir de ${brl(PLANOS.essencial.precoMensal)} por mês.`,
    "Uma assinatura vale para toda a equipe da granja.",
    "Pague por Pix, boleto ou cartão. Sem fidelidade.",
  ];

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-background px-4 py-[max(1.5rem,env(safe-area-inset-top))]">
      <Card className="reveal w-full max-w-lg space-y-5 p-6 md:p-8">
        <div className="text-center">
          <img
            src={logoUrl}
            alt="Aviário Pro"
            width={72}
            height={72}
            className="mx-auto h-[72px] w-[72px]"
          />
          <p className="eyebrow mt-3 inline-flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-primary" /> Novidade importante
          </p>
          <h1 className="mt-1 text-2xl md:text-3xl">O Aviário Pro agora é por assinatura</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {nome ? `${nome}, obrigado` : "Obrigado"} por usar o Aviário Pro
            {fazendaNome ? ` na ${fazendaNome}` : ""}. Para continuar evoluindo o app, com piloto
            automático, silo ao vivo, planejamento de abate e assistente com inteligência
            artificial, a partir de agora o uso é por <strong>mensalidade</strong>.
          </p>
        </div>

        <ul className="space-y-2">
          {itens.map((t) => (
            <li key={t} className="flex items-start gap-2 text-sm">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> {t}
            </li>
          ))}
        </ul>

        <div className="space-y-2">
          <Button className="h-12 w-full text-base" onClick={onVerPlanos}>
            Ver planos e começar {DIAS_TESTE_GRATIS} dias grátis
          </Button>
          <Button variant="outline" className="w-full" onClick={baixar} disabled={baixando}>
            {baixando ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}{" "}
            Baixar cópia dos meus dados
          </Button>
          <Button variant="ghost" className="w-full" onClick={sair}>
            <LogOut className="h-4 w-4" /> Sair da granja
          </Button>
        </div>

        <p className="text-center text-xs text-muted-foreground">
          <a href="/privacidade" className="underline">
            Política de privacidade
          </a>{" "}
          ·{" "}
          <a href="/excluir-conta" className="underline">
            Excluir conta e dados
          </a>
        </p>
      </Card>
    </div>
  );
}
