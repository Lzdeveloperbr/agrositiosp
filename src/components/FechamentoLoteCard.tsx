import { useId, useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { InputNumero } from "@/components/InputNumero";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Wheat, Calculator, CheckCircle2, FileText, ArrowRight } from "lucide-react";
import { fechamentoLote } from "@/lib/fechamentoLote";
import { custosDosLotes, salvarPrecosLote } from "@/lib/precos-lote";
import { lerCortes, programaRacaoDoLote } from "@/lib/racao-desempenho";
import { gerarFechamentoPDF } from "@/lib/pdf";
import type { SiloCalc } from "@/lib/silo";
import type { Lote } from "@/lib/types";
import { decBR, numBR } from "@/lib/numeros";

interface Props {
  lote: Lote;
  /** Motor do silo do lote (usePoultryOperation); nulo sem entregas nem pesagens do silo. */
  silo?: SiloCalc | null;
  carregandoSilo?: boolean;
  /** Abre o Silo ou as entregas com este lote em foco. */
  abrir?: (rota: "/silo" | "/entregas-racao") => void;
}

const kg = (n: number) => `${numBR(Math.max(0, Math.round(n)))} kg`;

type Custos = ReturnType<typeof custosDosLotes>;

export function FechamentoLoteCard({ lote, silo = null, carregandoSilo = false, abrir }: Props) {
  // Mesmos preços do "Resultado do lote" (guardados só neste aparelho), para as telas baterem.
  // A ficha só monta no navegador, com o lote já carregado.
  const [custos, setCustos] = useState<Custos>(custosDosLotes);
  const mudar = (k: keyof Custos) => (v: number | null) => {
    const valor = Math.max(0, v ?? 0);
    setCustos((c) => ({ ...c, [k]: valor }));
    salvarPrecosLote({ [k]: valor });
  };
  const f = fechamentoLote(lote, undefined, custos);
  // Mesmo programa de ração do Silo: modelo de consumo e dias de troca guardados neste aparelho.
  const programa = useMemo(() => programaRacaoDoLote(lote, silo, lerCortes(lote.id)), [lote, silo]);
  const fmt = (v: number) =>
    v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
  const fmtCentavos = (v: number) =>
    v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  const racaoTotalLote = programa.fases.reduce((s, fa) => s + fa.kgTotal, 0);
  const comSilo = !lote.encerrado && !!silo;
  // Releitura do mesmo lote mantém o silo anterior na tela; só a primeira leitura espera.
  const esperandoSilo = carregandoSilo && !silo;

  return (
    <div className="space-y-4">
      {/* Fechamento financeiro */}
      <Card className="p-5" style={{ background: "var(--gradient-surface)" }}>
        <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
          <h2 className="font-display font-semibold text-lg flex items-center gap-2">
            <Calculator className="h-5 w-5 text-primary" /> Fechamento financeiro
          </h2>
          <Button
            size="sm"
            variant="outline"
            onClick={() => gerarFechamentoPDF(lote, f, programa.fases)}
          >
            <FileText className="h-4 w-4 mr-1" /> Exportar PDF
          </Button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
          <Field label="R$ por pintinho">
            {(id) => (
              <InputNumero
                id={id}
                value={custos.precoPintinho}
                onValor={mudar("precoPintinho")}
                zeroVazio
              />
            )}
          </Field>
          <Field label="R$ por kg de ração">
            {(id) => (
              <InputNumero
                id={id}
                value={custos.precoRacaoKg}
                onValor={mudar("precoRacaoKg")}
                zeroVazio
              />
            )}
          </Field>
          <Field label="R$ por kg vivo">
            {(id) => (
              <InputNumero
                id={id}
                value={custos.precoKgVivo}
                onValor={mudar("precoKgVivo")}
                zeroVazio
              />
            )}
          </Field>
          <Field label="Outros custos (R$)">
            {(id) => (
              <InputNumero
                id={id}
                value={custos.outrosCustos}
                onValor={mudar("outrosCustos")}
                zeroVazio
                milhar
              />
            )}
          </Field>
        </div>
        <p className="-mt-2 mb-4 text-[11px] text-muted-foreground">
          Preços guardados só neste aparelho e usados em todas as telas de resultado dos lotes.
        </p>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Linha label="Receita estimada" valor={fmt(f.receitaEstimada)} tom="primary" />
          <Linha label="Custo pintinhos" valor={fmt(f.custoPintinhos)} />
          <Linha label="Custo ração" valor={fmt(f.custoRacao)} />
          <Linha label="Outros custos" valor={fmt(f.custoOutros)} />
          <Linha label="Custo total" valor={fmt(f.custoTotal)} tom="destructive" />
          <Linha
            label={f.lucroLiquido >= 0 ? "Lucro líquido" : "Prejuízo"}
            valor={fmt(f.lucroLiquido)}
            tom={f.lucroLiquido >= 0 ? "accent" : "destructive"}
            grande
          />
          <Linha
            label="Margem"
            valor={`${decBR(f.margemPct, 1)}%`}
            tom={f.margemPct >= 0 ? "accent" : "destructive"}
          />
          <Linha
            label="R$ por ave viva"
            valor={fmtCentavos(f.lucroPorAve)}
            tom={f.lucroPorAve >= 0 ? "primary" : "destructive"}
          />
        </div>
      </Card>

      {/* Programa de ração */}
      <Card className="p-5" style={{ background: "var(--gradient-surface)" }}>
        <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
          <h2 className="font-display font-semibold text-lg flex items-center gap-2">
            <Wheat className="h-5 w-5 text-primary" /> Programa de ração
          </h2>
          <Badge variant="outline">Total ~{decBR(racaoTotalLote / 1000, 1)} t no lote</Badge>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
          {programa.fases.map((fa) => (
            <div
              key={fa.id}
              className={`rounded-lg p-3 border ${fa.status === "atual" ? "border-primary/40 bg-primary/5" : "border-border/60 bg-card/40"}`}
            >
              <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{fa.nome}</p>
              <p className="text-xs text-muted-foreground">
                D{fa.inicioDia}–D{fa.fimDia}
              </p>
              <p className="font-display font-bold text-lg mt-1 tabular-nums">{kg(fa.kgTotal)}</p>
              <p className="text-xs text-muted-foreground">
                {fa.status === "concluida"
                  ? "concluída"
                  : fa.status === "atual"
                    ? `em andamento · faltam ${kg(fa.kgRestante)}`
                    : "próxima"}
              </p>
            </div>
          ))}
        </div>

        {!lote.encerrado && (
          <div className="rounded-lg p-3 border border-border/60 bg-muted/30 grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
            <div>
              <p className="text-xs text-muted-foreground">A consumir até o abate</p>
              <p className="font-semibold tabular-nums">{kg(programa.restanteLoteKg)}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">No silo agora (estimado)</p>
              <p className="font-semibold tabular-nums">
                {esperandoSilo ? "Carregando…" : silo ? kg(silo.estoqueAtualKg) : "—"}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Ainda a comprar até o abate</p>
              <p className="font-semibold tabular-nums">
                {esperandoSilo ? "Carregando…" : comSilo ? kg(programa.aComprarKg) : "—"}
              </p>
            </div>
          </div>
        )}

        {!lote.encerrado &&
          !esperandoSilo &&
          (comSilo ? (
            programa.aComprarKg <= 0 && (
              <div className="mt-3 rounded-lg p-3 bg-success/10 border border-success/30 flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-success shrink-0 mt-0.5" />
                <p className="text-sm">O silo tem ração para chegar ao abate.</p>
              </div>
            )
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">
              Sem entregas de ração lançadas para este lote: o estoque do silo e o que falta comprar
              aparecem depois da primeira entrega.
              {abrir && (
                <Button
                  variant="link"
                  className="h-auto p-0 pl-1 align-baseline"
                  onClick={() => abrir("/entregas-racao")}
                >
                  Lançar entrega
                </Button>
              )}
            </p>
          ))}

        <p className="mt-3 text-[11px] text-muted-foreground">
          {lote.encerrado
            ? "Ração estimada por fase até o último registro do lote, pelo modelo de consumo do Silo."
            : "Mesmo modelo de consumo e dias de troca de ração do Silo."}
        </p>
        {abrir && !lote.encerrado && (
          <Button variant="outline" size="sm" className="mt-3" onClick={() => abrir("/silo")}>
            Abrir no Silo <ArrowRight className="h-4 w-4 ml-1" />
          </Button>
        )}
      </Card>
    </div>
  );
}

function Field({ label, children }: { label: string; children: (id: string) => React.ReactNode }) {
  const id = useId();
  return (
    <div className="space-y-1">
      <Label htmlFor={id} className="text-xs">
        {label}
      </Label>
      {children(id)}
    </div>
  );
}

function Linha({
  label,
  valor,
  tom,
  grande,
}: {
  label: string;
  valor: string;
  tom?: "primary" | "accent" | "destructive";
  grande?: boolean;
}) {
  const cor =
    tom === "destructive"
      ? "text-destructive"
      : tom === "accent"
        ? "text-chart-2"
        : tom === "primary"
          ? "text-primary"
          : "text-foreground";
  return (
    <div
      className={`rounded-lg p-3 border border-border/60 ${grande ? "bg-primary/5 col-span-2" : "bg-card/40"}`}
    >
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p
        className={`font-display font-bold tabular-nums ${grande ? "text-2xl" : "text-lg"} ${cor}`}
      >
        {valor}
      </p>
    </div>
  );
}
