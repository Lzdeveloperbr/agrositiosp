// Escolha do lote em foco quando há mais de um lote ativo (um por galpão).
// Some sozinho com um lote só; a escolha vale para todas as telas (useLoteEmFoco).
import { Bird } from "lucide-react";
import { cn } from "@/lib/utils";
import { fmtData, hojeISO, idadeDias } from "@/lib/data";
import { useLoteEmFoco } from "@/lib/lote-foco";

export function SeletorLote({ className }: { className?: string }) {
  const { lote, ativos, escolher } = useLoteEmFoco();
  if (ativos.length < 2) return null;
  const hoje = hojeISO();
  return (
    <div
      role="radiogroup"
      aria-label="Lote em foco"
      className={cn("-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-1", className)}
    >
      {ativos.map((l) => {
        const sel = l.id === lote?.id;
        const programado = (l.dataEntrada || "") > hoje;
        const detalhe = [
          l.galpao,
          programado ? `aloja ${fmtData(l.dataEntrada)}` : `D${idadeDias(l.dataEntrada)}`,
        ]
          .filter(Boolean)
          .join(" · ");
        return (
          <button
            key={l.id}
            type="button"
            role="radio"
            aria-checked={sel}
            onClick={() => escolher(l.id)}
            className={cn(
              "flex shrink-0 snap-start items-center gap-2 rounded-xl border px-3 py-1.5 text-left transition-colors",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              sel
                ? "border-primary bg-primary text-primary-foreground shadow-sm"
                : "border-border bg-card hover:bg-muted",
            )}
          >
            <Bird className={cn("h-4 w-4", sel ? "opacity-90" : "text-primary")} />
            <span>
              <span className="block text-sm font-semibold leading-tight">Lote {l.numero}</span>
              <span
                className={cn(
                  "block text-[11px] leading-tight",
                  sel ? "text-primary-foreground/80" : "text-muted-foreground",
                )}
              >
                {detalhe}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
