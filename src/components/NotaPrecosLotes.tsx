import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import { PRECOS_LOTE_PADRAO, lerPrecosLote, type PrecosLote } from "@/lib/precos-lote";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** Mostra com que preços a receita e os custos dos lotes foram calculados, e onde mudá-los. */
export function NotaPrecosLotes({ className }: { className?: string }) {
  // Lidos depois de montar: os preços ficam só neste aparelho.
  const [p, setP] = useState<PrecosLote | null>(null);
  useEffect(() => setP(lerPrecosLote()), []);
  if (!p) return null;
  const exemplo =
    p.precoKgVivo === PRECOS_LOTE_PADRAO.precoKgVivo &&
    p.precoRacaoKg === PRECOS_LOTE_PADRAO.precoRacaoKg &&
    p.precoPintinho === PRECOS_LOTE_PADRAO.precoPintinho;
  return (
    <p className={cn("text-xs text-muted-foreground", className)}>
      Receita e custos com os preços de{" "}
      <Link to="/financeiro-lote" className="text-primary underline">
        Resultado do lote
      </Link>
      : {brl(p.precoKgVivo)}/kg vivo, {brl(p.precoRacaoKg)}/kg de ração e {brl(p.precoPintinho)} por
      pintinho
      {p.outrosCustos > 0 ? `, mais ${brl(p.outrosCustos)} de outros custos por lote` : ""}
      {exemplo ? " (valores de exemplo do app)" : ""}.
    </p>
  );
}
