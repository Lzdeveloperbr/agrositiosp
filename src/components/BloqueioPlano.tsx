import { Link } from "@tanstack/react-router";
import { Lock, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PLANOS, planoMinimo, type Recurso } from "@/lib/planos";

const O_QUE: Record<Recurso, string> = {
  base: "o Aviário Pro",
  piloto: "o piloto automático com plano de ação diário e o gêmeo 3D do galpão",
  racao_avancada: "as fases de ração e o diagnóstico de conversão e peso",
  abate: "o planejamento de abate",
  relatorios: "os relatórios, o histórico e o comparativo de lotes",
  financeiro_lote: "os custos e o resultado do lote",
  ia: "o assistente IA e a análise das aves por foto",
  whatsapp: "o bot do WhatsApp",
  integracoes: "as integrações e automações",
};

/** Aviso de recurso fora do plano, com convite para o upgrade. `compacto` para dentro de cartões. */
export function BloqueioPlano({
  recurso,
  compacto = false,
}: {
  recurso: Recurso;
  compacto?: boolean;
}) {
  const p = PLANOS[planoMinimo(recurso)];
  return (
    <Card
      className={`flex flex-col items-center text-center ${compacto ? "gap-2 p-4" : "gap-3 p-8"} border-dashed border-primary/40 bg-primary/5`}
    >
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary/15 text-primary">
        <Lock className="h-5 w-5" />
      </span>
      <div>
        <p className={`${compacto ? "text-base" : "text-xl"} font-bold`}>
          Disponível no plano {p.nome}
        </p>
        <p className="mt-1 max-w-md text-sm text-muted-foreground">
          Faça o upgrade para liberar {O_QUE[recurso]}. {p.chamada}.
        </p>
      </div>
      <Button asChild className={compacto ? "" : "h-11"}>
        <Link to="/assinatura">
          <Sparkles className="h-4 w-4" /> Ver planos
        </Link>
      </Button>
    </Card>
  );
}
