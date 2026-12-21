import { useEffect, useState } from "react";
import { Bell, BellOff, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useTarefas, useEstoque } from "@/lib/state";
import { notifPermissao, pedirPermissao, notificar, notifSupportada } from "@/lib/notifications";
import { toast } from "sonner";
import { qtd } from "@/lib/numeros";

export function NotificationsManager() {
  const [tarefas] = useTarefas();
  const [estoque] = useEstoque();
  const [perm, setPerm] = useState<string>("default");

  useEffect(() => {
    setPerm(String(notifPermissao()));
  }, []);

  // checador periódico (a cada 5 min enquanto app aberto)
  useEffect(() => {
    if (perm !== "granted") return;
    const checar = () => {
      // Alertas de lote (mortalidade, peso, ração, abate) vêm do piloto automático, com os motores compartilhados.
      const pend = tarefas.filter((t) => !t.concluida && t.prioridade === "alta");
      if (pend.length > 0)
        void notificar(
          `tarefa-alta`,
          "✅ Tarefas urgentes",
          qtd(
            pend.length,
            "tarefa de alta prioridade pendente",
            "tarefas de alta prioridade pendentes",
          ),
          "/tarefas",
        );
      const baixo = estoque.filter((i) => i.minimo !== undefined && i.quantidade <= i.minimo);
      if (baixo.length > 0)
        void notificar(
          `estoque-baixo`,
          "📦 Estoque baixo",
          qtd(baixo.length, "item abaixo do mínimo", "itens abaixo do mínimo"),
          "/estoque",
        );
    };
    checar();
    const t = setInterval(checar, 5 * 60 * 1000);
    return () => clearInterval(t);
  }, [perm, tarefas, estoque]);

  const ativar = async () => {
    const r = await pedirPermissao();
    setPerm(String(r));
    if (r === "granted") toast.success("Notificações ativadas! Você receberá alertas críticos.");
    else if (r === "denied") toast.error("Permissão negada. Ative nas configurações do navegador.");
    else if (r === "unsupported") toast.error("Seu navegador não suporta notificações.");
  };

  if (!notifSupportada() || perm === "granted") return null;

  return (
    <Card className="p-4 border-accent/40 bg-accent/5 flex items-center gap-3">
      <div className="h-10 w-10 rounded-lg bg-accent/15 text-accent flex items-center justify-center shrink-0">
        {perm === "denied" ? <BellOff className="h-5 w-5" /> : <Bell className="h-5 w-5" />}
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-sm">
          {perm === "denied" ? "Notificações bloqueadas" : "Ativar alertas da granja"}
        </p>
        <p className="text-xs text-muted-foreground">
          {perm === "denied"
            ? "Libere as notificações nas configurações do navegador para receber alertas críticos."
            : "Com o Aviário Pro aberto, o celular avisa as ações críticas do plano do dia: baixas, peso, calor, água, ração e abate."}
        </p>
      </div>
      {perm !== "denied" && (
        <Button size="sm" onClick={ativar}>
          <Check className="h-4 w-4 mr-1" /> Ativar
        </Button>
      )}
    </Card>
  );
}
