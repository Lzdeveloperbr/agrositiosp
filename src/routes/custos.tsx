import type { ElementType, ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useId, useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useLoteEmFoco } from "@/lib/lote-foco";
import { useLotes, useFinanceiro, estadoConjunto } from "@/lib/state";
import { CarregandoDados } from "@/components/CarregandoDados";
import { custosDosLotes, precoKgVivoAtual } from "@/lib/precos-lote";
import { fechamentoLote } from "@/lib/fechamentoLote";
import { analisarRelatorioLote } from "@/lib/relatorio-lote";
import { resolveLinhagem } from "@/lib/linhagens";
import { useMedicoesRelatorio } from "@/hooks/use-medicoes-relatorio";
import { TrendingUp, TrendingDown, Bird, Wallet, Percent, Scale, ArrowRight } from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Cell,
} from "recharts";
import { hojeISO } from "@/lib/data";
import { calcularResumoLote } from "@/lib/granja";
import { decBR, numBR, pctBR, reaisEixo } from "@/lib/numeros";

export const Route = createFileRoute("/custos")({
  head: () => ({
    meta: [
      { title: "Custos por Lote — Aviário Pro" },
      {
        name: "description",
        content:
          "Análise de custo, receita prevista, margem real e projeção de lucro de cada lote da granja com indicadores zootécnicos.",
      },
      { property: "og:title", content: "Custos por Lote — Aviário Pro" },
      {
        property: "og:description",
        content: "Custo por kg, margem e projeção de lucro do lote de frango.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CustosPage,
});

const fmt = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const fmtPct = (v: number) => pctBR(v, 2);

function CustosPage() {
  const [lotes, , estadoLotes] = useLotes();
  const [fin, , estadoFin] = useFinanceiro();
  // As despesas entram nas contas: sem elas, os números sairiam zerados.
  const estado = estadoConjunto(estadoLotes, estadoFin);
  const idLote = useId();
  // Sem escolha na tela, vale o lote em foco (os lotes chegam depois da primeira renderização).
  const { lote: loteFoco, ativos, escolher } = useLoteEmFoco();
  const [loteId, setLoteId] = useState<string>("");
  const lote = lotes.find((l) => l.id === loteId) ?? loteFoco ?? lotes[0];
  // Ração e uniformidade lançadas no dia, as mesmas do relatório do lote.
  const med = useMedicoesRelatorio(lote?.id ?? null);

  const analise = useMemo(() => {
    if (!lote) return null;
    const inicio = lote.dataEntrada;
    const ents = [...lote.entries].sort((a, b) => a.date.localeCompare(b.date));
    // Lote em andamento: tudo até hoje. Encerrado: até o último registro do ciclo.
    const fim = lote.encerrado ? (ents[ents.length - 1]?.date ?? hojeISO()) : hojeISO();
    const resumo = calcularResumoLote(lote);
    const mort = resumo.baixas;
    const vivas = resumo.vivas;
    const mortPct = resumo.mortalidadePct;
    // Última pesagem real; dias sem peso não zeram custo/kg nem margem.
    const pesoG = resumo.ultimaPesagem?.pesoG ?? 0;
    const pesoKg = pesoG / 1000;
    const dias = Math.max(1, resumo.idade);
    // Conversão, ganho diário e IEP saem do mesmo cálculo do relatório do lote: ração lançada no
    // dia ou, sem ela, a curva da linhagem (marcada como estimada).
    const linhagem = resolveLinhagem(lote.linhagem);
    const rel = analisarRelatorioLote(
      lote,
      linhagem,
      fechamentoLote(lote, linhagem, custosDosLotes()),
      med.medicoes ?? [],
    );

    // Despesas reais lançadas no período (módulo granja)
    const despesas = fin.filter(
      (l) =>
        l.tipo === "despesa" &&
        (l.modulo === "granja" || !l.modulo) &&
        l.data >= inicio &&
        l.data <= fim,
    );
    const receitas = fin.filter(
      (l) => l.tipo === "receita" && l.modulo === "granja" && l.data >= inicio && l.data <= fim,
    );
    const totalDesp = despesas.reduce((s, l) => s + l.valor, 0);
    const totalRec = receitas.reduce((s, l) => s + l.valor, 0);

    // Quebra por categoria
    const porCat: Record<string, number> = {};
    despesas.forEach((d) => {
      porCat[d.categoria || "outros"] = (porCat[d.categoria || "outros"] || 0) + d.valor;
    });
    const catData = Object.entries(porCat)
      .map(([k, v]) => ({ name: k, valor: v }))
      .sort((a, b) => b.valor - a.valor);

    // Valor das aves pelo peso da última pesagem (no lote encerrado, o peso final), com o preço
    // do kg vivo de Resultado do lote. Receita lançada no financeiro vale mais que a estimativa.
    const preco = precoKgVivoAtual();
    const precoKg = preco.valor;
    const receitaPrevista = totalRec > 0 ? totalRec : vivas * pesoKg * precoKg;
    const margemPrevista = receitaPrevista - totalDesp;
    const margemPct = receitaPrevista > 0 ? (margemPrevista / receitaPrevista) * 100 : 0;

    // Custo por ave / por kg vivo da última pesagem
    const kgGanhoTotal = vivas * pesoKg;
    const custoPorAve = vivas > 0 ? totalDesp / vivas : 0;
    const custoPorKg = kgGanhoTotal > 0 ? totalDesp / kgGanhoTotal : 0;

    return {
      mort,
      vivas,
      mortPct,
      pesoKg,
      pesoG,
      dias,
      gpd: rel.gpdMedioG,
      totalDesp,
      totalRec,
      encerrado: !!lote.encerrado,
      catData,
      precoKg,
      precoExemplo: preco.exemplo,
      receitaPrevista,
      margemPrevista,
      margemPct,
      ca: rel.ca,
      consumo: rel.consumo,
      iep: rel.iep,
      idadeAbate: Math.max(resumo.idade, lote.previsaoAbateDias || 42),
      custoPorAve,
      custoPorKg,
    };
  }, [lote, fin, med.medicoes]);

  return (
    <AppShell>
      <div className="space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl md:text-3xl font-display font-bold">Custos por Lote</h1>
            <p className="text-muted-foreground text-sm">
              Despesas lançadas, valor das aves e indicadores zootécnicos do lote.
            </p>
          </div>
          <div className="min-w-[220px]">
            <Label htmlFor={idLote} className="text-xs">
              Lote
            </Label>
            <Select
              value={lote?.id ?? ""}
              onValueChange={(v) => {
                setLoteId(v);
                if (ativos.some((l) => l.id === v)) escolher(v);
              }}
            >
              <SelectTrigger id={idLote}>
                <SelectValue placeholder="Selecione" />
              </SelectTrigger>
              <SelectContent>
                {lotes.map((l) => (
                  <SelectItem key={l.id} value={l.id}>
                    Lote {l.numero} {l.encerrado ? "(encerrado)" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </header>

        {estado !== "pronto" ? (
          <CarregandoDados estado={estado} texto="Carregando lote, despesas e estoque…" />
        ) : !lote ? (
          <Card className="p-8 text-center text-muted-foreground">
            <Bird className="h-10 w-10 mx-auto mb-2 opacity-40" />
            <p>Cadastre um lote para ver os custos.</p>
            <Button asChild size="sm" className="mt-3">
              <Link to="/granja">Ir para Granja</Link>
            </Button>
          </Card>
        ) : (
          analise && (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <Kpi
                  label="Aves vivas"
                  value={analise.vivas.toLocaleString("pt-BR")}
                  hint={`${fmtPct(analise.mortPct)} mort.`}
                  icon={Bird}
                  tone="primary"
                />
                <Kpi
                  label="Peso médio"
                  value={
                    analise.pesoG > 0
                      ? `${Math.round(analise.pesoG).toLocaleString("pt-BR")} g`
                      : "—"
                  }
                  hint={analise.gpd !== null ? `${decBR(analise.gpd, 0)} g/dia` : "sem pesagem"}
                  icon={Scale}
                  tone="accent"
                />
                <Kpi
                  label="Custo / kg vivo"
                  value={fmt(analise.custoPorKg)}
                  hint={`Custo/ave ${fmt(analise.custoPorAve)}`}
                  icon={Wallet}
                  tone={
                    analise.precoKg > 0 && analise.custoPorKg > analise.precoKg
                      ? "destructive"
                      : "muted"
                  }
                />
                <Kpi
                  label={analise.ca.medida ? "Conversão alimentar" : "Conversão (estimada)"}
                  value={
                    med.estado === "carregando"
                      ? "…"
                      : analise.ca.valor !== null
                        ? decBR(analise.ca.valor, 2)
                        : "—"
                  }
                  hint={
                    med.estado === "carregando"
                      ? "Lendo a ração lançada…"
                      : analise.consumo.fonte === "medido"
                        ? `Ração lançada ÷ peso vivo · ref. ${decBR(analise.ca.referencia, 2)}`
                        : analise.consumo.fonte === "parcial"
                          ? `Ração lançada em ${analise.consumo.diasMedidos} de ${analise.consumo.diasLote} dias`
                          : med.estado === "erro"
                            ? "Sem conexão: pela curva da linhagem"
                            : "Pela curva da linhagem (sem ração lançada)"
                  }
                  icon={Percent}
                  tone={
                    !analise.ca.medida || analise.ca.valor === null
                      ? "muted"
                      : analise.ca.valor <= analise.ca.referencia * 1.02
                        ? "primary"
                        : "destructive"
                  }
                />
              </div>

              <Card className="p-5" style={{ background: "var(--gradient-surface)" }}>
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div>
                    <h2 className="font-display font-semibold">
                      {analise.encerrado ? "Resultado do lote" : "Situação financeira hoje"}
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      {analise.totalRec > 0
                        ? "Receitas e despesas lançadas no financeiro durante o ciclo."
                        : analise.encerrado
                          ? "Aves vivas × peso final × preço do kg vivo, menos as despesas lançadas."
                          : "Quanto valem as aves hoje (aves vivas × última pesagem × preço do kg vivo), menos as despesas lançadas até agora."}
                    </p>
                  </div>
                  {analise.encerrado && (
                    <Badge
                      variant={
                        analise.margemPct >= 15
                          ? "default"
                          : analise.margemPct >= 0
                            ? "secondary"
                            : "destructive"
                      }
                    >
                      Margem {fmtPct(analise.margemPct)}
                    </Badge>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <Box
                    label={
                      analise.totalRec > 0
                        ? "Receitas lançadas"
                        : analise.encerrado
                          ? "Valor das aves no fechamento"
                          : "Valor das aves hoje"
                    }
                    value={fmt(analise.receitaPrevista)}
                    sub={analise.totalRec > 0 ? "no financeiro" : `${fmt(analise.precoKg)}/kg`}
                    icon={TrendingUp}
                    positive
                  />
                  <Box
                    label="Despesas lançadas"
                    value={fmt(analise.totalDesp)}
                    sub={`${analise.dias} dias de lote`}
                    icon={TrendingDown}
                  />
                  <Box
                    label={analise.encerrado ? "Saldo do lote" : "Saldo se vendesse hoje"}
                    value={fmt(analise.margemPrevista)}
                    sub={analise.margemPrevista >= 0 ? "no positivo" : "atenção"}
                    icon={Wallet}
                    positive={analise.margemPrevista >= 0}
                  />
                </div>
                {analise.totalRec === 0 && (analise.precoKg === 0 || analise.precoExemplo) && (
                  <p className="text-xs text-muted-foreground mt-3">
                    {analise.precoKg === 0
                      ? "Sem preço do kg vivo, o valor das aves fica zerado. "
                      : `Valor das aves com o preço de exemplo do app (${fmt(analise.precoKg)}/kg). `}
                    Digite o seu em{" "}
                    <Link to="/financeiro-lote" className="text-primary underline">
                      Resultado do lote
                    </Link>
                    .
                  </p>
                )}
                {!analise.encerrado && (
                  <p className="text-xs text-muted-foreground mt-3">
                    O resultado previsto até o abate, com ração e pintinhos, está em{" "}
                    <Link to="/financeiro-lote" className="text-primary underline">
                      Resultado do lote
                    </Link>
                    .
                  </p>
                )}
              </Card>

              <Card className="p-5">
                <h3 className="font-semibold mb-3">Despesas por categoria</h3>
                {analise.catData.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Sem despesas lançadas no período do lote.{" "}
                    <Link to="/financeiro" className="text-primary underline">
                      Lançar uma despesa
                    </Link>
                    .
                  </p>
                ) : (
                  <ResponsiveContainer width="100%" height={240}>
                    <BarChart data={analise.catData} layout="vertical" margin={{ left: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                      <XAxis type="number" tickFormatter={reaisEixo} fontSize={11} />
                      <YAxis dataKey="name" type="category" fontSize={12} width={110} />
                      <Tooltip
                        formatter={(v: number) => fmt(v)}
                        contentStyle={{
                          background: "var(--popover)",
                          border: "1px solid var(--border)",
                          borderRadius: 8,
                        }}
                      />
                      <Bar dataKey="valor" radius={[0, 6, 6, 0]}>
                        {analise.catData.map((_, i) => (
                          <Cell key={i} fill={i === 0 ? "var(--primary)" : "var(--chart-2)"} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </Card>

              <Card className="p-5">
                <h3 className="font-semibold mb-3">Indicadores zootécnicos</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                  <Mini label="Dias do lote" v={`${analise.dias}`} />
                  <Mini label="Mortalidade" v={fmtPct(analise.mortPct)} />
                  <Mini label="GPD" v={analise.gpd !== null ? `${decBR(analise.gpd, 0)} g` : "—"} />
                  <Mini
                    label={analise.iep.projetado ? `IEP projetado (D${analise.idadeAbate})` : "IEP"}
                    v={
                      med.estado === "carregando" && !analise.iep.projetado
                        ? "…"
                        : analise.iep.valor !== null
                          ? numBR(Math.round(analise.iep.valor))
                          : "—"
                    }
                  />
                </div>
                <p className="text-[11px] text-muted-foreground mt-2">
                  IEP = (Viabilidade × Peso) / (CA × Idade) × 100. Alvo &gt; 350.
                  {analise.iep.projetado
                    ? " No lote em andamento, projetado para o abate com o peso previsto e a CA de referência, como no relatório do lote."
                    : ""}
                </p>
              </Card>

              <div className="flex gap-2">
                <Button asChild variant="outline" size="sm">
                  <Link to="/granja">Editar lote</Link>
                </Button>
                <Button asChild size="sm">
                  <Link to="/relatorios">
                    Ver relatórios <ArrowRight className="h-4 w-4 ml-1" />
                  </Link>
                </Button>
              </div>
            </>
          )
        )}
      </div>
    </AppShell>
  );
}

function Kpi({
  label,
  value,
  hint,
  icon: Icon,
  tone,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon: ElementType;
  tone?: string;
}) {
  const toneCls =
    tone === "destructive"
      ? "text-destructive"
      : tone === "primary"
        ? "text-primary"
        : tone === "accent"
          ? "text-chart-2"
          : "text-muted-foreground";
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between mb-1">
        <span className="text-xs text-muted-foreground">{label}</span>
        <Icon className={`h-4 w-4 ${toneCls}`} />
      </div>
      <div className="text-xl font-display font-bold">{value}</div>
      {hint && <div className="text-[11px] text-muted-foreground mt-0.5">{hint}</div>}
    </Card>
  );
}
function Box({
  label,
  value,
  sub,
  icon: Icon,
  positive,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  icon: ElementType;
  positive?: boolean;
}) {
  return (
    <div className="p-3 rounded-lg border border-border/60 bg-background/40">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Icon className={`h-3.5 w-3.5 ${positive ? "text-primary" : "text-destructive"}`} /> {label}
      </div>
      <div className={`text-lg font-bold mt-1 ${positive ? "text-primary" : "text-destructive"}`}>
        {value}
      </div>
      <div className="text-[11px] text-muted-foreground">{sub}</div>
    </div>
  );
}
function Mini({ label, v }: { label: string; v: string }) {
  return (
    <div className="p-2.5 rounded-md bg-muted/40">
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div className="font-semibold">{v}</div>
    </div>
  );
}
