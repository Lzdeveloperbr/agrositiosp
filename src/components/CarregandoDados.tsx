import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import type { EstadoCarga } from "@/lib/state";

/**
 * Aparece enquanto a primeira leitura da nuvem não chegou, para a tela não dizer
 * "nenhum lote" (nem oferecer criar outro) só porque a internet está lenta.
 */
export function CarregandoDados({
  estado,
  texto = "Carregando dados da granja…",
  className,
}: {
  estado: EstadoCarga;
  texto?: string;
  className?: string;
}) {
  const erro = estado === "erro";
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex items-center justify-center gap-2 rounded-xl border border-dashed p-8 text-center text-sm",
        erro ? "border-warning/60 text-foreground" : "border-border text-muted-foreground",
        className,
      )}
    >
      <Spinner className="size-5 shrink-0 text-primary" aria-hidden />
      <span>{erro ? "Sem conexão com a nuvem agora. Tentando de novo sozinho…" : texto}</span>
    </div>
  );
}
