import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { StatCard } from "@/components/StatCard";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useLotes, useFinanceiro } from "@/lib/state";
import { BarChart3, Trophy, TrendingUp, Wallet, Sprout } from "lucide-react";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";
import { isoLocal, diffDias, hojeISO } from "@/lib/data";
import { decBR, numBR, qtd, reaisEixo } from "@/lib/numeros";

export const Route = createFileRoute("/indicadores")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Indicadores Comparativos — Aviário Pro" },
      {
        name: "description",
        content:
          "Compare lotes e períodos com ranking de desempenho, gráficos e evolução financeira da propriedade.",
      },
      { property: "og:title", content: "Indicadores Comparativos — Aviário Pro" },
      { property: "og:description", content: "Ranking de lotes e evolução financeira mês a mês." },
    ],
  }),
  component: IndicadoresPage,
});

const fmtBRL = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const n2 = (v: number | null) => (typeof v === "number" && Number.isFinite(v) ? decBR(v, 2) : "—");

type LoteKPI = {
  id: string;
  numero: string;
  dias: number;
  alojadas: number;
  vivas: number;
  mortPct: number;
  viab: number;
  pesoKg: number | null;
  gpd: number | null;
  iep: number | null;
  encerrado: boolean;
};

function IndicadoresPage() {
  const [lotes, , estadoLotes] = useLotes();
  const [financ] = useFinanceiro();
  const [meses, setMeses] = useState(12);

  const kpis: LoteKPI[] = useMemo(() => {
    return lotes.map((l) => {
      const entries = [...(l.entries ?? [])]
        .filter((e) => e.date >= l.dataEntrada && e.date <= hojeISO())
        .sort((a, b) => a.date.localeCompare(b.date));
      const mortos = entries.reduce((s, e) => s + (e.mortalidade || 0) + (e.eliminados || 0), 0);
      const dataReferencia = l.encerrado ? (entries.at(-1)?.date ?? hojeISO()) : hojeISO();
      const dias = Math.max(0, diffDias(l.dataEntrada, dataReferencia));
      const alojadas = l.quantidadeInicial || 0;
      const vivas = Math.max(alojadas - mortos, 0);
      const viab = alojadas ? (vivas / alojadas) * 100 : 0;
      const pesagens = entries.filter((e) => Number(e.pesoMedioG) > 0);
      const pesagem = pesagens.at(-1);
      const anterior = pesagens.at(-2);
      const ultimoPeso = Number(pesagem?.pesoMedioG ?? 0);
      const pesoKg = pesagem ? ultimoPeso / 1000 : null;
      const intervalo = pesagem && anterior ? diffDias(anterior.date, pesagem.date) : 0;
      const gpd =
        intervalo > 0 ? (ultimoPeso - Number(anterior?.pesoMedioG ?? 0)) / intervalo : null;
      const iep = null; // Sem conversão alimentar real, não calcular IEP.
      return {
        id: l.id,
        numero: l.numero,
        dias,
        alojadas,
        vivas,
        mortPct: alojadas ? (mortos / alojadas) * 100 : 0,
        viab,
        pesoKg,
        gpd,
        iep,
        encerrado: !!l.encerrado,
      };
    });
  }, [lotes]);

  // Lote em andamento ainda vai perder aves: o ranking e as médias usam os encerrados
  // (ciclo completo) e os em andamento aparecem depois, marcados.
  const ranking = useMemo(
    () => [...kpis].sort((a, b) => Number(b.encerrado) - Number(a.encerrado) || b.viab - a.viab),
    [kpis],
  );
  const encerradosKpi = kpis.filter((k) => k.encerrado);
  const baseKpi = encerradosKpi.length ? encerradosKpi : kpis;
  const melhor = [...baseKpi].sort((a, b) => b.viab - a.viab)[0];
  const mediaViab = baseKpi.length
    ? baseKpi.reduce((s, k) => s + k.viab, 0) / baseKpi.length
    : null;
  const gpdValidos = kpis
    .map((k) => k.gpd)
    .filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  const mediaGPD = gpdValidos.length
    ? gpdValidos.reduce((s, v) => s + v, 0) / gpdValidos.length
    : null;

  const serieFin = useMemo(() => {
    const base = new Date();
    const out: { mes: string; receita: number; despesa: number; lucro: number }[] = [];
    for (let i = meses - 1; i >= 0; i--) {
      const d = new Date(base.getFullYear(), base.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const rows = financ.filter((l) => (l.data ?? "").startsWith(key));
      const receita = rows.filter((l) => l.tipo === "receita").reduce((s, l) => s + l.valor, 0);
      const despesa = rows.filter((l) => l.tipo === "despesa").reduce((s, l) => s + l.valor, 0);
      out.push({
        mes: d.toLocaleDateString("pt-BR", { month: "short" }),
        receita,
        despesa,
        lucro: receita - despesa,
      });
    }
    return out;
  }, [financ, meses]);

  const totalReceita = serieFin.reduce((s, m) => s + m.receita, 0);
  const totalDespesa = serieFin.reduce((s, m) => s + m.despesa, 0);

  const porCategoria = useMemo(() => {
    const map = new Map<string, number>();
    const limite = isoLocal(new Date(new Date().setMonth(new Date().getMonth() - meses)));
    financ
      .filter((l) => l.tipo === "despesa" && (l.data ?? "") >= limite)
      .forEach((l) =>
        map.set(l.categoria || "Outros", (map.get(l.categoria || "Outros") ?? 0) + l.valor),
      );
    return [...map.entries()]
      .map(([categoria, valor]) => ({ categoria, valor }))
      .sort((a, b) => b.valor - a.valor)
      .slice(0, 8);
  }, [financ, meses]);

  return (
    <AppShell>
      <div className="space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow">Inteligência</p>
            <h1 className="text-2xl md:text-3xl font-display font-bold tracking-[-0.03em]">
              Indicadores Comparativos
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Compare lotes e períodos com ranking de desempenho.
            </p>
          </div>
          <div className="flex gap-2">
            {[3, 6, 12, 24].map((m) => (
              <Button
                key={m}
                size="sm"
                variant={meses === m ? "default" : "outline"}
                onClick={() => setMeses(m)}
              >
                {m}m
              </Button>
            ))}
          </div>
        </header>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard
            label="Maior viabilidade"
            value={melhor ? `${n2(melhor.viab)}%` : "—"}
            hint={
              melhor
                ? `Lote ${melhor.numero}${encerradosKpi.length ? " · encerrado" : " · em andamento"}`
                : "sem dados"
            }
            icon={Trophy}
            tone="accent"
          />
          <StatCard
            label="Lotes registrados"
            value={String(kpis.length)}
            hint={`${qtd(encerradosKpi.length, "encerrado", "encerrados")} · ${kpis.length - encerradosKpi.length} em andamento`}
            icon={BarChart3}
            tone="primary"
          />
          <StatCard
            label="Viabilidade média"
            value={`${n2(mediaViab)}%`}
            hint={`GPD médio ${n2(mediaGPD)} g/dia`}
            icon={TrendingUp}
            tone="primary"
          />
          <StatCard
            label="Resultado do período"
            value={fmtBRL(totalReceita - totalDespesa)}
            hint={`${fmtBRL(totalReceita)} - ${fmtBRL(totalDespesa)}`}
            icon={Wallet}
            tone={totalReceita - totalDespesa >= 0 ? "accent" : "destructive"}
          />
        </div>

        <Tabs defaultValue="lotes">
          <TabsList className="flex-wrap h-auto">
            <TabsTrigger value="lotes">Lotes</TabsTrigger>
            <TabsTrigger value="financeiro">Financeiro</TabsTrigger>
          </TabsList>

          <TabsContent value="lotes" className="space-y-4 mt-4">
            <Card className="p-4">
              <h2 className="font-semibold mb-3">Viabilidade por lote</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={ranking.map((r) => ({
                      nome: r.numero,
                      Viabilidade: Number(r.viab.toFixed(1)),
                    }))}
                  >
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis dataKey="nome" fontSize={11} />
                    <YAxis
                      fontSize={11}
                      width={36}
                      tickFormatter={numBR}
                      // Viabilidades ficam todas perto de 100%: o eixo começa perto do menor valor
                      // para a diferença entre lotes aparecer.
                      domain={[(min: number) => Math.max(0, Math.floor(min - 1)), 100]}
                      allowDataOverflow
                    />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="Viabilidade" fill="var(--primary)" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="p-4 overflow-x-auto">
              <h2 className="font-semibold mb-3">Ranking de desempenho</h2>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>#</TableHead>
                    <TableHead>Lote</TableHead>
                    <TableHead className="text-right">Dias</TableHead>
                    <TableHead className="text-right">Alojadas</TableHead>
                    <TableHead className="text-right">Mort.</TableHead>
                    <TableHead className="text-right">Viab.</TableHead>
                    <TableHead className="text-right">Peso</TableHead>
                    <TableHead className="text-right">GPD</TableHead>
                    <TableHead className="text-right">IEP / CA</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {ranking.map((r, i) => (
                    <TableRow key={r.id}>
                      <TableCell>
                        {r.encerrado || !encerradosKpi.length ? `${i + 1}º` : "—"}
                      </TableCell>
                      <TableCell className="font-medium whitespace-nowrap">
                        {r.numero}
                        {!r.encerrado && (
                          <Badge variant="secondary" className="ml-1.5 text-[10px]">
                            em andamento
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{r.dias}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {r.alojadas.toLocaleString("pt-BR")}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{n2(r.mortPct)}%</TableCell>
                      <TableCell className="text-right tabular-nums">{n2(r.viab)}%</TableCell>
                      <TableCell className="text-right tabular-nums whitespace-nowrap">
                        {n2(r.pesoKg)} kg
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{n2(r.gpd)} g</TableCell>
                      <TableCell className="text-right">
                        <Badge variant="outline">Sem CA real</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                  {ranking.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={9} className="text-center text-muted-foreground py-8">
                        {estadoLotes === "pronto"
                          ? "Nenhum lote cadastrado ainda."
                          : estadoLotes === "erro"
                            ? "Sem conexão com a nuvem agora. Tentando de novo sozinho…"
                            : "Carregando lotes…"}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </Card>
          </TabsContent>

          <TabsContent value="financeiro" className="space-y-4 mt-4">
            <Card className="p-4">
              <h2 className="font-semibold mb-3">Receita x Despesa x Lucro</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={serieFin}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis dataKey="mes" fontSize={11} />
                    <YAxis fontSize={11} width={72} tickFormatter={reaisEixo} />
                    <Tooltip formatter={(v) => fmtBRL(Number(v))} />
                    <Legend />
                    <Line
                      type="monotone"
                      dataKey="receita"
                      stroke="var(--primary)"
                      strokeWidth={2}
                      dot={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="despesa"
                      stroke="var(--destructive)"
                      strokeWidth={2}
                      dot={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="lucro"
                      stroke="var(--chart-2)"
                      strokeWidth={2}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>
            <Card className="p-4">
              <h2 className="font-semibold mb-3">Maiores despesas por categoria</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={porCategoria} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis type="number" fontSize={11} />
                    <YAxis type="category" dataKey="categoria" width={110} fontSize={11} />
                    <Tooltip formatter={(v) => fmtBRL(Number(v))} />
                    <Bar dataKey="valor" fill="var(--destructive)" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </AppShell>
  );
}
