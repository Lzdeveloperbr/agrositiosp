import type { ElementType } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { AppShell } from "@/components/AppShell";
import { CarregandoDados } from "@/components/CarregandoDados";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useLotes } from "@/lib/state";
import { fechamentoLote } from "@/lib/fechamentoLote";
import { custosDosLotes } from "@/lib/precos-lote";
import { NotaPrecosLotes } from "@/components/NotaPrecosLotes";
import { History, Trophy, TrendingUp, Scale, Bird, ArrowRight, Award } from "lucide-react";
import {
  LineChart,
  Line,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";
import { fmtData } from "@/lib/data";
import { decBR, numBR, qtd } from "@/lib/numeros";

export const Route = createFileRoute("/historico-lotes")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Histórico & Benchmark — Aviário Pro" },
      {
        name: "description",
        content:
          "Evolução histórica dos lotes da granja com média móvel, recorde de melhor lote e comparação contra o benchmark da fazenda.",
      },
      { property: "og:title", content: "Histórico & Benchmark — Aviário Pro" },
      {
        property: "og:description",
        content:
          "Evolução histórica dos lotes da granja com média móvel, recorde de melhor lote e comparação contra o benchmark da fazenda.",
      },
    ],
  }),
  component: HistoricoLotes,
});

function HistoricoLotes() {
  const [lotes, , estadoLotes] = useLotes();

  const dados = useMemo(() => {
    // Mesmos preços de "Resultado do lote" (guardados neste aparelho) para todos os lotes.
    const custos = custosDosLotes();
    const calc = lotes.map((l) => ({ lote: l, f: fechamentoLote(l, undefined, custos) }));
    // ordem cronológica
    return calc.sort((a, b) => a.lote.dataEntrada.localeCompare(b.lote.dataEntrada));
  }, [lotes]);

  const fmt = (v: number) =>
    v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
  const fmtCentavos = (v: number) =>
    v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2 });

  if (dados.length === 0) {
    return (
      <AppShell>
        <div className="space-y-4">
          <h1 className="text-3xl md:text-4xl font-display font-bold flex items-center gap-2">
            <History className="h-7 w-7 text-primary" /> Histórico & Benchmark
          </h1>
          {estadoLotes !== "pronto" ? (
            <CarregandoDados estado={estadoLotes} texto="Carregando lotes…" />
          ) : (
            <Card className="p-8 text-center border-dashed">
              <Bird className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
              <p className="text-muted-foreground">Nenhum lote registrado ainda.</p>
              <Button asChild className="mt-3">
                <Link to="/granja">Cadastrar lote</Link>
              </Button>
            </Card>
          )}
        </div>
      </AppShell>
    );
  }

  // Benchmark = média dos lotes encerrados (ciclo completo). Um lote em andamento ainda
  // não fechou mortalidade nem peso, então só entra na média se nenhum lote foi encerrado.
  // A CA do fechamento é a de referência da linhagem (não medida), por isso não vira recorde.
  const n = dados.length;
  const fechados = dados.filter((d) => d.lote.encerrado);
  const base = fechados.length ? fechados : dados;
  const nb = base.length;
  const comPeso = base.filter((d) => d.f.pesoMedioG !== null);
  const media = {
    mort: base.reduce((s, d) => s + d.f.mortPct, 0) / nb,
    viab: base.reduce((s, d) => s + d.f.viabilidade, 0) / nb,
    pesoRef: comPeso.length
      ? comPeso.reduce((s, d) => s + d.f.pesoVsMetaPct, 0) / comPeso.length
      : null,
    lucroAve: base.reduce((s, d) => s + d.f.lucroPorAve, 0) / nb,
    lucro: base.reduce((s, d) => s + d.f.lucroLiquido, 0) / nb,
  };

  // Melhores (recordes)
  const melhorLucro = [...base].sort((a, b) => b.f.lucroLiquido - a.f.lucroLiquido)[0];
  const melhorMort = [...base].sort((a, b) => a.f.mortPct - b.f.mortPct)[0];
  const melhorPeso = [...comPeso].sort((a, b) => b.f.pesoVsMetaPct - a.f.pesoVsMetaPct)[0];
  const pct = (v: number) => `${v > 0 ? "+" : ""}${decBR(v, 1)}%`;

  const chartData = dados.map((d, i) => {
    // média móvel últimos 3
    const slice = dados.slice(Math.max(0, i - 2), i + 1);
    const m3 = slice.reduce((s, x) => s + x.f.mortPct, 0) / slice.length;
    return {
      lote: d.lote.numero,
      Mortalidade: Number(d.f.mortPct.toFixed(2)),
      Media3: Number(m3.toFixed(2)),
    };
  });

  // Peso: diferença em pontos percentuais contra a média de "peso vs referência".
  function badgePeso(valor: number | null) {
    if (valor === null || media.pesoRef === null) return null;
    const diff = valor - media.pesoRef;
    if (Math.abs(diff) < 1)
      return (
        <Badge variant="outline" className="text-[10px]">
          na média
        </Badge>
      );
    return diff > 0 ? (
      <Badge className="text-[10px] bg-primary/20 text-primary border-primary/40">
        +{decBR(diff, 1)} p.p. melhor
      </Badge>
    ) : (
      <Badge variant="destructive" className="text-[10px]">
        {decBR(diff, 1)} p.p. pior
      </Badge>
    );
  }

  function badgeBenchmark(valor: number, benchmark: number, menorMelhor = false) {
    const diff = menorMelhor ? benchmark - valor : valor - benchmark;
    const pct = benchmark !== 0 ? (diff / Math.abs(benchmark)) * 100 : 0;
    if (Math.abs(pct) < 2)
      return (
        <Badge variant="outline" className="text-[10px]">
          na média
        </Badge>
      );
    if (pct > 0)
      return (
        <Badge className="text-[10px] bg-primary/20 text-primary border-primary/40">
          +{decBR(pct, 1)}% melhor
        </Badge>
      );
    return (
      <Badge variant="destructive" className="text-[10px]">
        {decBR(Math.abs(pct), 1)}% pior
      </Badge>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <header>
          <h1 className="text-3xl md:text-4xl font-display font-bold flex items-center gap-2">
            <History className="h-7 w-7 text-primary" /> Histórico & Benchmark
          </h1>
          <p className="text-muted-foreground mt-1">
            {qtd(n, "lote", "lotes")} na sua granja.{" "}
            {fechados.length
              ? `Benchmark: ${fechados.length === 1 ? "o lote encerrado" : `média dos ${fechados.length} lotes encerrados`}.`
              : "Nenhum lote encerrado ainda: a média usa os lotes em andamento."}
          </p>
        </header>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Card className="p-4" style={{ background: "var(--gradient-surface)" }}>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
              Mortalidade média
            </p>
            <p className="font-display font-bold text-2xl text-destructive">
              {decBR(media.mort, 2)}%
            </p>
          </Card>
          <Card className="p-4" style={{ background: "var(--gradient-surface)" }}>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
              Viabilidade média
            </p>
            <p className="font-display font-bold text-2xl text-primary">{decBR(media.viab, 2)}%</p>
          </Card>
          <Card className="p-4" style={{ background: "var(--gradient-surface)" }}>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
              Peso vs referência
            </p>
            <p className="font-display font-bold text-2xl text-chart-2">
              {media.pesoRef === null ? "—" : pct(media.pesoRef)}
            </p>
          </Card>
          <Card className="p-4" style={{ background: "var(--gradient-surface)" }}>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
              Lucro/ave médio
            </p>
            <p className="font-display font-bold text-2xl text-primary">
              {fmtCentavos(media.lucroAve)}
            </p>
          </Card>
        </div>
        <NotaPrecosLotes className="-mt-2" />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Recorde
            icon={Trophy}
            label="🥇 Maior lucro"
            lote={melhorLucro.lote.numero}
            valor={fmt(melhorLucro.f.lucroLiquido)}
            id={melhorLucro.lote.id}
          />
          <Recorde
            icon={Award}
            label="✨ Menor mortalidade"
            lote={melhorMort.lote.numero}
            valor={`${decBR(melhorMort.f.mortPct, 2)}%`}
            id={melhorMort.lote.id}
          />
          {melhorPeso && (
            <Recorde
              icon={Scale}
              label="🎯 Melhor peso vs referência"
              lote={melhorPeso.lote.numero}
              valor={pct(melhorPeso.f.pesoVsMetaPct)}
              id={melhorPeso.lote.id}
            />
          )}
        </div>

        <Card className="p-5" style={{ background: "var(--gradient-surface)" }}>
          <h2 className="font-display font-semibold text-lg mb-3">
            Mortalidade por lote (%) e média móvel de 3 lotes
          </h2>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.3} />
              <XAxis dataKey="lote" fontSize={11} stroke="var(--muted-foreground)" />
              <YAxis fontSize={11} stroke="var(--muted-foreground)" tickFormatter={numBR} />
              <Tooltip
                contentStyle={{
                  background: "var(--popover)",
                  border: "1px solid var(--border)",
                  borderRadius: 8,
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line
                type="monotone"
                dataKey="Mortalidade"
                stroke="var(--destructive)"
                strokeWidth={2}
                dot
              />
              <Line
                type="monotone"
                dataKey="Media3"
                stroke="var(--muted-foreground)"
                strokeWidth={1.5}
                strokeDasharray="5 5"
                name="Média 3"
              />
            </LineChart>
          </ResponsiveContainer>
        </Card>

        <Card className="p-0 overflow-hidden" style={{ background: "var(--gradient-surface)" }}>
          <div className="p-4 border-b border-border/60">
            <h2 className="font-display font-semibold text-lg">Lote a lote vs benchmark</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Comparado contra a média histórica da sua granja
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-muted-foreground uppercase tracking-wider bg-muted/30">
                <tr>
                  <th className="text-left py-3 px-4">Lote</th>
                  <th className="text-left py-3">Entrada</th>
                  <th className="text-right py-3">Mort. vs média</th>
                  <th className="text-right py-3 pr-2">Peso vs ref.</th>
                  <th className="text-right py-3 pr-2">Lucro vs média</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {[...dados].reverse().map((d) => (
                  <tr key={d.lote.id} className="border-t border-border/40 hover:bg-muted/20">
                    <td className="py-3 px-4 font-semibold">
                      {d.lote.numero}{" "}
                      <Badge variant="secondary" className="ml-1 text-[10px]">
                        {d.lote.encerrado ? "encerrado" : "em andamento"}
                      </Badge>
                    </td>
                    <td className="py-3 text-muted-foreground text-xs">
                      {fmtData(d.lote.dataEntrada)}
                    </td>
                    <td className="py-3 text-right">
                      <div className="tabular-nums">{decBR(d.f.mortPct, 2)}%</div>
                      <div className="mt-0.5">{badgeBenchmark(d.f.mortPct, media.mort, true)}</div>
                    </td>
                    <td className="py-3 text-right pr-2">
                      <div className="tabular-nums">
                        {d.f.pesoMedioG === null ? "—" : pct(d.f.pesoVsMetaPct)}
                      </div>
                      <div className="mt-0.5">
                        {badgePeso(d.f.pesoMedioG === null ? null : d.f.pesoVsMetaPct)}
                      </div>
                    </td>
                    <td className="py-3 text-right pr-2">
                      <div
                        className={`tabular-nums font-semibold ${d.f.lucroLiquido >= 0 ? "text-primary" : "text-destructive"}`}
                      >
                        {fmt(d.f.lucroLiquido)}
                      </div>
                      <div className="mt-0.5">{badgeBenchmark(d.f.lucroLiquido, media.lucro)}</div>
                    </td>
                    <td className="py-3 pr-3">
                      <Button asChild size="icon" variant="ghost" className="h-7 w-7">
                        <Link
                          to="/granja/$id"
                          params={{ id: d.lote.id }}
                          aria-label={`Abrir o lote ${d.lote.numero}`}
                          title={`Abrir o lote ${d.lote.numero}`}
                        >
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}

function Recorde({
  icon: Icon,
  label,
  lote,
  valor,
  id,
}: {
  icon: ElementType;
  label: string;
  lote: string;
  valor: string;
  id: string;
}) {
  return (
    <Card className="p-4 border-primary/30 bg-primary/5">
      <div className="flex items-center gap-2 mb-2">
        <Icon className="h-4 w-4 text-primary" />
        <span className="text-xs font-semibold uppercase tracking-wide text-primary">{label}</span>
      </div>
      <p className="font-display font-bold text-2xl">{valor}</p>
      <Link
        to="/granja/$id"
        params={{ id }}
        className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1 mt-1"
      >
        Lote {lote} <ArrowRight className="h-3 w-3" />
      </Link>
    </Card>
  );
}
