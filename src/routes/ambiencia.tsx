import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useId, useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { numBR } from "@/lib/numeros";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Thermometer,
  Wind,
  Gauge,
  Bird,
  TrendingUp,
  Snowflake,
  Flame,
  AlertTriangle,
} from "lucide-react";
import {
  pressaoIdealPa,
  planoVentilacaoMinima,
  sensacaoTermica,
  statusTermico,
  LINHAGEM_LABEL,
  type Linhagem,
} from "@/lib/linhagens";
import { useLoteEmFoco } from "@/lib/lote-foco";
import { SeletorLote } from "@/components/SeletorLote";
import { useFazenda } from "@/lib/cloud/fazenda";
import { fetchWeather } from "@/lib/weather";
import { calcularResumoLote } from "@/lib/granja";
import { refCA, refConsumoAcumG, refPesoG } from "@/lib/silo";
import { hojeISO } from "@/lib/data";
import { abrirLancamentoRapido } from "@/components/LancamentoRapido";
import { InputNumero } from "@/components/InputNumero";

export const Route = createFileRoute("/ambiencia")({
  head: () => ({
    meta: [
      { title: "Ambiência do Aviário — Aviário Pro" },
      {
        name: "description",
        content:
          "Calculadora profissional de pressão negativa, troca de ar mínima, sensação térmica das aves e comparativo de peso por linhagem (Cobb 500 / Ross 308).",
      },
      { property: "og:title", content: "Ambiência do Aviário — Aviário Pro" },
      {
        property: "og:description",
        content: "Pressão, ventilação mínima e sensação térmica pela idade real do lote.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AmbienciaPage,
});

const STORAGE_KEY = "agro:ambiencia:cfg";
type Cfg = {
  larguraM: number;
  comprimentoM: number;
  alturaM: number;
  totalExaustores: number;
  capExaustorCfm: number;
  cicloSegundos: number;
  linhagem: Linhagem;
};
const DEFAULT_CFG: Cfg = {
  larguraM: 14,
  comprimentoM: 120,
  alturaM: 3,
  totalExaustores: 10,
  capExaustorCfm: 24000,
  cicloSegundos: 300,
  linhagem: "ross_ap95",
};

function AmbienciaPage() {
  const idCampo = useId();
  const { lote: ativo } = useLoteEmFoco();
  const { fazendaId, coords, client } = useFazenda();
  const [cfg, setCfg] = useState<Cfg>(DEFAULT_CFG);
  const [temp, setTemp] = useState<number>(28);
  const [umid, setUmid] = useState<number>(70);
  const [vento, setVento] = useState<number>(1.5);
  const [climaLoading, setClimaLoading] = useState(false);
  // De onde vieram temperatura/umidade: medição interna do dia, clima externo ou digitação.
  const [origem, setOrigem] = useState<{ tipo: "manual" | "externo" | "interno"; data?: string }>({
    tipo: "manual",
  });

  // Persistência
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY + ":" + (fazendaId ?? "_"));
      if (raw) setCfg({ ...DEFAULT_CFG, ...JSON.parse(raw) });
    } catch {
      /* falha de armazenamento/leitura ignorada de propósito: a tela segue sem esse dado */
    }
  }, [fazendaId]);
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY + ":" + (fazendaId ?? "_"), JSON.stringify(cfg));
    } catch {
      /* falha de armazenamento/leitura ignorada de propósito: a tela segue sem esse dado */
    }
  }, [cfg, fazendaId]);

  // Lote ativo: idade pelo calendário (D0 = alojamento), vivas descontando mortes e eliminados.
  const resumo = ativo ? calcularResumoLote(ativo) : null;
  const idadeDias = resumo ? Math.max(1, resumo.idade) : 21;
  const numeroAves = resumo ? resumo.vivas : 20000;
  // Linhagem e sexo do lote (a configuração da tela só vale sem lote ativo).
  const linhagemEf: Linhagem = ativo?.linhagem ?? cfg.linhagem;
  const sexoEf = ativo?.sexo ?? "misto";
  const pesadoHoje = !!resumo?.ultimaPesagem && resumo.ultimaPesagem.idade === resumo.idade;

  // Usa a medição interna de hoje, quando existe.
  useEffect(() => {
    if (!ativo) return;
    let cancel = false;
    void client
      .from("lote_medicoes")
      .select("data,temperatura_c,umidade_pct")
      .eq("lote_id", ativo.id)
      .eq("data", hojeISO())
      .maybeSingle()
      .then(({ data }) => {
        if (cancel || !data || data.temperatura_c == null) return;
        setTemp(Number(data.temperatura_c));
        if (data.umidade_pct != null) setUmid(Number(data.umidade_pct));
        setVento(0);
        setOrigem({ tipo: "interno", data: data.data });
      });
    return () => {
      cancel = true;
    };
  }, [ativo?.id, client]);
  const pesoMedioG =
    resumo?.ultimaPesagem && resumo.ultimaPesagem.idade === resumo.idade
      ? resumo.ultimaPesagem.pesoG
      : resumo
        ? Math.round(resumo.pesoProjetadoHojeG)
        : 0;

  // Pressão
  const pressao = useMemo(() => pressaoIdealPa(cfg.larguraM), [cfg.larguraM]);

  // Ventilação mínima
  const ventilacao = useMemo(
    () =>
      planoVentilacaoMinima({
        idadeDias,
        numeroAves,
        capacidadeExaustorCfm: cfg.capExaustorCfm,
        totalExaustores: cfg.totalExaustores,
        cicloSegundos: cfg.cicloSegundos,
      }),
    [idadeDias, numeroAves, cfg],
  );

  // Sensação térmica
  const et = useMemo(() => sensacaoTermica(temp, umid, vento), [temp, umid, vento]);
  const status = useMemo(() => statusTermico(et, idadeDias), [et, idadeDias]);

  // Curva peso
  const meta = Math.round(refPesoG(idadeDias, linhagemEf, sexoEf));
  const diffPct = pesoMedioG ? ((pesoMedioG - meta) / meta) * 100 : 0;
  const corPeso = !pesoMedioG
    ? "text-muted-foreground"
    : Math.abs(diffPct) <= 3
      ? "text-emerald-600"
      : diffPct < -3
        ? "text-destructive"
        : "text-amber-600";

  const carregarClima = async () => {
    if (!coords) return;
    setClimaLoading(true);
    try {
      const w = await fetchWeather(coords.lat, coords.lon);
      if (w?.current) {
        setTemp(w.current.tempC);
        setUmid(w.current.umidade);
        setOrigem({ tipo: "externo" });
        setVento(Math.round((w.current.vento / 3.6) * 10) / 10);
      }
    } finally {
      setClimaLoading(false);
    }
  };

  // Curva visualização (peso real vs meta nas semanas chave)
  const curva = [0, 7, 14, 21, 28, 35, 42, 49, 56].map((dia) => ({
    dia,
    peso: Math.round(refPesoG(dia, linhagemEf, sexoEf)),
    consumoAcum: Math.round(refConsumoAcumG(dia, linhagemEf, sexoEf)),
    ca: refCA(dia, linhagemEf, sexoEf),
  }));

  return (
    <AppShell>
      <div className="space-y-6">
        <header className="flex items-start justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-2xl md:text-3xl font-display font-bold flex items-center gap-2">
              <Wind className="h-6 w-6 text-primary" /> Ambiência do Aviário
            </h1>
            <p className="text-muted-foreground text-sm">
              Pressão negativa, troca de ar mínima, sensação térmica e curva de linhagem.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={carregarClima} disabled={climaLoading}>
            <Thermometer className="h-4 w-4 mr-2" /> {climaLoading ? "Lendo…" : "Usar clima atual"}
          </Button>
        </header>

        <SeletorLote />

        {/* Configuração do galpão */}
        <Card className="p-4">
          <h3 className="font-semibold mb-3 flex items-center gap-2">
            <Gauge className="h-4 w-4 text-primary" /> Configuração do galpão
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div>
              <Label htmlFor={`${idCampo}-largura`} className="text-xs">
                Largura (m)
              </Label>
              <InputNumero
                id={`${idCampo}-largura`}
                value={cfg.larguraM}
                onValor={(v) => setCfg((c) => ({ ...c, larguraM: Math.max(0, v ?? 0) }))}
                zeroVazio
              />
            </div>
            <div>
              <Label htmlFor={`${idCampo}-comprimento`} className="text-xs">
                Comprimento (m)
              </Label>
              <InputNumero
                id={`${idCampo}-comprimento`}
                value={cfg.comprimentoM}
                onValor={(v) => setCfg((c) => ({ ...c, comprimentoM: Math.max(0, v ?? 0) }))}
                zeroVazio
              />
            </div>
            <div>
              <Label htmlFor={`${idCampo}-altura`} className="text-xs">
                Pé direito (m)
              </Label>
              <InputNumero
                id={`${idCampo}-altura`}
                value={cfg.alturaM}
                onValor={(v) => setCfg((c) => ({ ...c, alturaM: Math.max(0, v ?? 0) }))}
                zeroVazio
              />
            </div>
            <div>
              <Label htmlFor={`${idCampo}-exaustores`} className="text-xs">
                Nº de exaustores
              </Label>
              <InputNumero
                id={`${idCampo}-exaustores`}
                value={cfg.totalExaustores}
                onValor={(v) => setCfg((c) => ({ ...c, totalExaustores: Math.max(0, v ?? 0) }))}
                zeroVazio
                inteiro
              />
            </div>
            <div>
              <Label htmlFor={`${idCampo}-cfm`} className="text-xs">
                Capacidade exaustor (CFM)
              </Label>
              <InputNumero
                id={`${idCampo}-cfm`}
                value={cfg.capExaustorCfm}
                onValor={(v) => setCfg((c) => ({ ...c, capExaustorCfm: Math.max(0, v ?? 0) }))}
                zeroVazio
                milhar
              />
            </div>
            <div>
              <Label htmlFor={`${idCampo}-ciclo`} className="text-xs">
                Ciclo (segundos)
              </Label>
              <InputNumero
                id={`${idCampo}-ciclo`}
                value={cfg.cicloSegundos}
                onValor={(v) => setCfg((c) => ({ ...c, cicloSegundos: Math.max(0, v ?? 0) }))}
                zeroVazio
                inteiro
              />
            </div>
            <div className="col-span-2">
              <Label htmlFor={`${idCampo}-linhagem`} className="text-xs">
                Linhagem
              </Label>
              <Select
                value={linhagemEf}
                disabled={!!ativo}
                onValueChange={(v) => setCfg({ ...cfg, linhagem: v as Linhagem })}
              >
                <SelectTrigger id={`${idCampo}-linhagem`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="cobb500">Cobb 500</SelectItem>
                  <SelectItem value="ross_ap95">Ross AP95 (Ross 308 AP)</SelectItem>
                  <SelectItem value="ross308">Ross 308</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </Card>

        {/* Pressão estática */}
        <Card className="p-4">
          <h3 className="font-semibold mb-3 flex items-center gap-2">
            <Gauge className="h-4 w-4 text-primary" /> Pressão estática ideal (negativa)
          </h3>
          <div className="grid grid-cols-3 gap-3">
            <Stat label="Mínima" value={`${numBR(pressao.min)} Pa`} hint="Inlets pouco abertos" />
            <Stat
              label="Recomendada"
              value={`${numBR(pressao.recomendada)} Pa`}
              hint={`Largura ${cfg.larguraM} m`}
              highlight
            />
            <Stat label="Máxima" value={`${numBR(pressao.max)} Pa`} hint="Inlets bem fechados" />
          </div>
          <p className="text-xs text-muted-foreground mt-3">
            Ajuste a abertura dos <strong>inlets</strong> até o manômetro marcar a pressão
            recomendada com os exaustores em modo túnel/mínima. Pressão mais alta = jato de ar
            atravessa o galpão sem cair sobre as aves jovens.
          </p>
        </Card>

        {/* Troca de ar mínima */}
        <Card className="p-4">
          <h3 className="font-semibold mb-3 flex items-center gap-2">
            <Wind className="h-4 w-4 text-primary" /> Troca de ar mínima
          </h3>
          <div className="text-xs text-muted-foreground mb-3">
            Lote ativo:{" "}
            {ativo ? (
              <Badge variant="outline">
                Lote {ativo.numero} · {idadeDias} dias · {numeroAves.toLocaleString("pt-BR")} aves
              </Badge>
            ) : (
              "Sem lote ativo (usando 20.000 aves @ 21 dias)"
            )}
            .
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Stat
              label="CFM total exigido"
              value={ventilacao.cfmTotalNecessario.toLocaleString("pt-BR")}
              hint={`pés³/min · ≈ ${Math.round(ventilacao.cfmTotalNecessario * 0.0283).toLocaleString("pt-BR")} m³/min`}
            />
            <Stat
              label="Exaustores necessários"
              value={`${ventilacao.exaustoresNecessarios} / ${cfg.totalExaustores}`}
              hint={ventilacao.capacidadeOk ? "Capacidade OK" : "Insuficiente"}
            />
            <Stat
              label="Tempo ligado por ciclo"
              value={`${ventilacao.segundosLigado1Exaustor}s`}
              hint={`${ventilacao.porcentagemDoCiclo}% do ciclo de ${ventilacao.cicloSegundos}s`}
              highlight
            />
            <Stat
              label="Volume / ciclo"
              value={ventilacao.necessarioCiclo.toLocaleString("pt-BR")}
              hint={`ft³ necessários`}
            />
          </div>
          {!ventilacao.capacidadeOk && (
            <div className="mt-3 flex items-start gap-2 p-2.5 rounded-md border border-destructive/40 bg-destructive/5 text-xs">
              <AlertTriangle className="h-4 w-4 text-destructive shrink-0 mt-0.5" />
              <span>
                Capacidade insuficiente — você precisa de{" "}
                <strong>{ventilacao.exaustoresNecessarios}</strong> exaustores e tem{" "}
                <strong>{cfg.totalExaustores}</strong>. Aumente capacidade ou reduza densidade.
              </span>
            </div>
          )}
          <p className="text-xs text-muted-foreground mt-3">
            Recomendação: programar timer do controlador para{" "}
            <strong>
              {ventilacao.segundosLigado1Exaustor}s ligado /{" "}
              {Math.max(0, ventilacao.cicloSegundos - ventilacao.segundosLigado1Exaustor)}s
              desligado
            </strong>
            .
          </p>
        </Card>

        {/* Sensação térmica */}
        <Card className="p-4">
          <h3 className="font-semibold mb-3 flex items-center gap-2">
            <Thermometer className="h-4 w-4 text-primary" /> Sensação térmica das aves
          </h3>
          <div className="grid grid-cols-3 gap-3 mb-3">
            <div>
              <Label htmlFor={`${idCampo}-temp`} className="text-xs">
                Temperatura (°C)
              </Label>
              <InputNumero
                id={`${idCampo}-temp`}
                value={temp}
                onValor={(v) => {
                  setTemp(v ?? 0);
                  setOrigem({ tipo: "manual" });
                }}
                zeroVazio
              />
            </div>
            <div>
              <Label htmlFor={`${idCampo}-umid`} className="text-xs">
                Umidade (%)
              </Label>
              <InputNumero
                id={`${idCampo}-umid`}
                value={umid}
                onValor={(v) => {
                  setUmid(Math.max(0, v ?? 0));
                  setOrigem({ tipo: "manual" });
                }}
                zeroVazio
              />
            </div>
            <div>
              <Label htmlFor={`${idCampo}-vento`} className="text-xs">
                Vento (m/s)
              </Label>
              <InputNumero
                id={`${idCampo}-vento`}
                value={vento}
                onValor={(v) => setVento(Math.max(0, v ?? 0))}
                zeroVazio
              />
            </div>
          </div>
          {origem.tipo === "externo" ? (
            <p className="mb-3 flex items-start gap-2 rounded-lg border border-warning/60 bg-warning/10 p-3 text-xs">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> Valores do clima externo da
              região (previsão do tempo), não da temperatura dentro do galpão. Use só como
              referência e meça no galpão, na altura das aves.
            </p>
          ) : origem.tipo === "interno" ? (
            <p className="mb-3 rounded-lg border border-success/40 bg-success/5 p-3 text-xs">
              Medição interna do galpão registrada hoje.
            </p>
          ) : null}
          <div className="flex items-center gap-4 p-4 rounded-lg border border-border/60 bg-muted/30">
            <div className="text-4xl">
              {status.faixa.includes("Calor") || status.faixa.includes("Estresse") ? (
                <Flame className="h-10 w-10 text-destructive" />
              ) : status.faixa.includes("Frio") ? (
                <Snowflake className="h-10 w-10 text-sky-600" />
              ) : (
                <Thermometer className="h-10 w-10 text-emerald-600" />
              )}
            </div>
            <div className="flex-1">
              <div className="text-xs text-muted-foreground">
                {origem.tipo === "externo"
                  ? "Referência externa (não é o galpão)"
                  : "Sensação térmica das aves"}
              </div>
              <div className="text-3xl font-bold">
                {et.toLocaleString("pt-BR", { maximumFractionDigits: 1, minimumFractionDigits: 1 })}{" "}
                °C
              </div>
              <div className={`text-sm font-medium ${status.cor}`}>{status.faixa}</div>
              <div className="text-xs text-muted-foreground mt-1">{status.recomendacao}</div>
            </div>
          </div>
          {ativo && (
            <Button
              className="mt-3 w-full sm:w-auto"
              onClick={() => abrirLancamentoRapido(ativo.id)}
            >
              <Thermometer className="h-4 w-4" /> Registrar medição do galpão
            </Button>
          )}
        </Card>

        {/* Curva de peso x linhagem */}
        <Card className="p-4">
          <h3 className="font-semibold mb-3 flex items-center gap-2">
            <Bird className="h-4 w-4 text-primary" /> Peso vivo x meta {LINHAGEM_LABEL[linhagemEf]}
          </h3>
          <div className="grid grid-cols-3 gap-3 mb-3">
            <Stat
              label="Idade do lote"
              value={`${idadeDias} d`}
              hint={ativo ? `Lote ${ativo.numero}` : "Sem lote ativo"}
            />
            <Stat
              label="Referência hoje (g)"
              value={meta.toLocaleString("pt-BR")}
              hint={`${LINHAGEM_LABEL[linhagemEf]} · ${sexoEf}`}
            />
            <Stat
              label={pesadoHoje ? "Pesado hoje (g)" : "Previsto hoje (g)"}
              value={pesoMedioG ? pesoMedioG.toLocaleString("pt-BR") : "—"}
              hint={
                pesoMedioG
                  ? `${diffPct >= 0 ? "+" : ""}${diffPct.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% vs referência`
                  : "Lançar pesagem"
              }
              className={corPeso}
              highlight
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="text-muted-foreground">
                <tr>
                  <th className="text-left py-1.5">Idade</th>
                  <th className="text-right">Meta (g)</th>
                  <th className="text-right">Cons. acum.</th>
                  <th className="text-right">CA</th>
                </tr>
              </thead>
              <tbody>
                {curva.map((c) => (
                  <tr
                    key={c.dia}
                    className={`border-t border-border/40 ${Math.floor(idadeDias / 7) * 7 === c.dia ? "bg-primary/5 font-medium" : ""}`}
                  >
                    <td className="py-1.5">{c.dia} d</td>
                    <td className="text-right">{c.peso.toLocaleString("pt-BR")}</td>
                    <td className="text-right">{c.consumoAcum.toLocaleString("pt-BR")} g</td>
                    <td className="text-right">
                      {c.ca.toLocaleString("pt-BR", {
                        maximumFractionDigits: 2,
                        minimumFractionDigits: 2,
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted-foreground mt-3">
            <TrendingUp className="h-3 w-3 inline mr-1" /> Lance o peso médio nos lançamentos
            diários do lote para o sistema comparar automaticamente com a meta da linhagem.
          </p>
        </Card>
      </div>
    </AppShell>
  );
}

function Stat({
  label,
  value,
  hint,
  highlight,
  className,
}: {
  label: string;
  value: string | number;
  hint?: string;
  highlight?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`p-3 rounded-md border ${highlight ? "border-primary/40 bg-primary/5" : "border-border/60"}`}
    >
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className={`text-lg font-bold ${className ?? ""}`}>{value}</div>
      {hint && <div className="text-[10px] text-muted-foreground mt-0.5">{hint}</div>}
    </div>
  );
}
