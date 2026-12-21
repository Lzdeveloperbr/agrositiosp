import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { StatCard } from "@/components/StatCard";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  Truck,
  Package,
  Calendar as CalIcon,
  FileText,
  Plus,
  Upload,
  Download,
  Search,
  Eye,
  Trash2,
  BarChart3,
  Image as ImageIcon,
  Drumstick,
  Scale,
  Boxes,
  Settings2,
} from "lucide-react";
import { ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid, BarChart, Bar } from "recharts";
import { useFazenda } from "@/lib/cloud/fazenda";
import { compressFile, uploadFotoBlob } from "@/lib/cloud/uploadFoto";
import { useLoteEmFoco } from "@/lib/lote-foco";
import { SeletorLote } from "@/components/SeletorLote";
import { usePoultryOperation } from "@/hooks/use-poultry-operation";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { identidadeRelatorio } from "@/lib/relatorio-identidade";
import { savePdf } from "@/lib/pdfHistory";
import { fmtData, hojeISO, isoLocal } from "@/lib/data";
import { numBR, qtd } from "@/lib/numeros";
import { protegerTextoPdf } from "@/lib/pdf-texto";
import { InputNumero } from "@/components/InputNumero";
import { mensagemDeErro } from "@/lib/erros";
import { esquecerLeituras } from "@/hooks/use-poultry-operation";

export const Route = createFileRoute("/entregas-racao")({
  head: () => ({
    meta: [
      { property: "og:title", content: "Controle de Ração — Aviário Pro" },
      {
        property: "og:description",
        content:
          "Registro simples de entregas de ração no aviário: kg, placa, motorista, data, foto da nota e do caminhão.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Controle de Ração — Aviário Pro" },
      {
        name: "description",
        content:
          "Registro simples de entregas de ração no aviário: kg, placa, motorista, data, foto da nota e do caminhão.",
      },
    ],
  }),
  component: EntregasRacaoPage,
});

type Entrega = {
  id: string;
  data: string;
  motorista?: string;
  placa?: string;
  quantidade_kg: number;
  documento_url?: string; // foto da nota
  foto_caminhao_url?: string; // foto do caminhão
  observacoes?: string;
  lote_id?: string | null; // lote da granja ao qual a entrega pertence
};

function fmtKg(n: number) {
  const v = Math.round(n);
  if (Math.abs(v) >= 1000)
    return `${(v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: v % 1000 === 0 ? 0 : 1 })} t`;
  return `${v.toLocaleString("pt-BR")} kg`;
}
function todayISO() {
  return hojeISO();
}
const caminhoes = (n: number) => `${n} ${n === 1 ? "caminhão" : "caminhões"}`;

function EntregasRacaoPage() {
  const { client, fazendaId } = useFazenda();
  const [todas, setTodas] = useState<Entrega[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  // Lote em foco (escolhido quando há mais de um galpão alojado) — a ração é sempre por lote.
  const { lote: loteAtivo, estado: estadoLotes } = useLoteEmFoco();

  // Entregas do lote ativo (inclui registros antigos sem lote feitos após o alojamento)
  const entregas = useMemo(() => {
    if (!loteAtivo) return todas.filter((e) => !e.lote_id);
    return todas.filter(
      (e) => e.lote_id === loteAtivo.id || (!e.lote_id && e.data >= loteAtivo.dataEntrada),
    );
  }, [todas, loteAtivo]);

  const entregasOutrosLotes = useMemo(
    () => todas.filter((e) => !entregas.includes(e)),
    [todas, entregas],
  );

  const setEntregas = setTodas;

  useEffect(() => {
    if (!fazendaId) {
      setLoading(false);
      return;
    }
    let cancel = false;
    client
      .from("entregas_racao")
      .select("*")
      .order("data", { ascending: false })
      .then(({ data }) => {
        if (cancel) return;
        setTodas(data || []);
        setLoading(false);
      });
    return () => {
      cancel = true;
    };
  }, [client, fazendaId]);

  const stats = useMemo(() => {
    const hoje = todayISO();
    const d7 = new Date();
    d7.setDate(d7.getDate() - 7);
    const iso7 = isoLocal(d7);
    const d30 = new Date();
    d30.setDate(d30.getDate() - 30);
    const iso30 = isoLocal(d30);
    const sum = (arr: Entrega[]) => arr.reduce((s, x) => s + (Number(x.quantidade_kg) || 0), 0);
    const hojeArr = entregas.filter((e) => e.data === hoje);
    const semArr = entregas.filter((e) => e.data >= iso7);
    const mesArr = entregas.filter((e) => e.data >= iso30);
    return {
      hoje: sum(hojeArr),
      hojeQt: hojeArr.length,
      semana: sum(semArr),
      semanaQt: semArr.length,
      mes: sum(mesArr),
      mesQt: mesArr.length,
      total: sum(entregas),
      totalQt: entregas.length,
    };
  }, [entregas]);

  const dataDiario = useMemo(() => {
    const map = new Map<string, number>();
    for (let i = 13; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      map.set(isoLocal(d), 0);
    }
    entregas.forEach((e) => {
      if (map.has(e.data)) map.set(e.data, (map.get(e.data) || 0) + Number(e.quantidade_kg || 0));
    });
    return Array.from(map.entries()).map(([data, kg]) => ({
      data: data.slice(5).split("-").reverse().join("/"),
      kg,
    }));
  }, [entregas]);

  async function addEntrega(e: Omit<Entrega, "id">) {
    if (!fazendaId) return;
    if (!loteAtivo) {
      toast.error("Cadastre um lote ativo na Granja antes de lançar entregas");
      return;
    }
    const { data, error } = await client
      .from("entregas_racao")
      .insert({ ...e, fazenda_id: fazendaId, lote_id: loteAtivo.id })
      .select()
      .single();
    if (error) {
      toast.error(mensagemDeErro(error, "Não foi possível registrar a entrega."));
      return;
    }
    esquecerLeituras();
    setEntregas((prev) => [data, ...prev]);
    toast.success("Entrega registrada");
  }
  async function delEntrega(id: string) {
    const e = entregas.find((x) => x.id === id);
    const qual = e ? ` de ${fmtData(e.data)} (${fmtKg(Number(e.quantidade_kg) || 0)})` : "";
    if (!confirm(`Excluir a entrega${qual}? O estoque do silo é recalculado sem ela.`)) return;
    const { error } = await client.from("entregas_racao").delete().eq("id", id);
    if (error) return toast.error(mensagemDeErro(error, "Não foi possível excluir a entrega."));
    esquecerLeituras();
    setEntregas((prev) => prev.filter((e) => e.id !== id));
  }

  const filtradas = useMemo(() => {
    const lq = q.toLowerCase();
    return entregas.filter(
      (e) =>
        !q ||
        (e.motorista || "").toLowerCase().includes(lq) ||
        (e.placa || "").toLowerCase().includes(lq) ||
        e.data.includes(lq),
    );
  }, [entregas, q]);

  if (!fazendaId) {
    return (
      <AppShell>
        <Card className="p-6">Entre numa fazenda para usar o Controle de Ração.</Card>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <h1 className="font-display text-2xl md:text-3xl font-bold flex items-center gap-2">
              <Truck className="h-7 w-7 text-primary" /> Controle de Ração
            </h1>
            <p className="text-sm text-muted-foreground">
              Anote rápido cada caminhão de ração que chega no aviário.
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => exportarRelatorio(entregas)}>
              <Download className="h-4 w-4 mr-2" /> PDF
            </Button>
            <EntregaForm onSave={addEntrega} lote={loteAtivo} />
          </div>
        </div>

        <SeletorLote />

        <Card className="p-3 flex flex-wrap items-center gap-2 text-sm">
          <Drumstick className="h-4 w-4 text-primary" />
          {loteAtivo ? (
            <>
              <span className="font-semibold">Lote {loteAtivo.numero}</span>
              <Badge variant="outline" className="text-[10px]">
                alojado em {fmtData(loteAtivo.dataEntrada + "T00:00")}
              </Badge>
              <span className="text-xs text-muted-foreground">
                Todas as entregas e o estoque abaixo são só deste lote — ao iniciar um novo lote
                tudo começa zerado.
              </span>
              {entregasOutrosLotes.length > 0 && (
                <Badge variant="secondary" className="text-[10px]">
                  {qtd(
                    entregasOutrosLotes.length,
                    "entrega de outros lotes oculta",
                    "entregas de outros lotes ocultas",
                  )}
                </Badge>
              )}
            </>
          ) : (
            <span className="text-xs text-muted-foreground">
              {estadoLotes === "pronto"
                ? "Nenhum lote ativo — cadastre um lote na Granja para registrar entregas."
                : estadoLotes === "erro"
                  ? "Sem conexão com a nuvem agora. Tentando de novo sozinho…"
                  : "Carregando lotes…"}
            </span>
          )}
        </Card>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard
            label="Hoje"
            value={fmtKg(stats.hoje)}
            hint={caminhoes(stats.hojeQt)}
            icon={CalIcon}
            tone="primary"
          />
          <StatCard
            label="7 dias"
            value={fmtKg(stats.semana)}
            hint={caminhoes(stats.semanaQt)}
            icon={Truck}
            tone="accent"
          />
          <StatCard
            label="30 dias"
            value={fmtKg(stats.mes)}
            hint={caminhoes(stats.mesQt)}
            icon={Package}
            tone="muted"
          />
          <StatCard
            label="Total"
            value={fmtKg(stats.total)}
            hint={caminhoes(stats.totalQt)}
            icon={BarChart3}
            tone="primary"
          />
        </div>

        <Card className="p-4">
          <h3 className="font-semibold mb-3 text-sm">Entregas — últimos 14 dias</h3>
          <div className="h-56">
            <ResponsiveContainer>
              <BarChart data={dataDiario}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="data" fontSize={11} />
                <YAxis fontSize={11} tickFormatter={numBR} />
                <Tooltip formatter={(v) => fmtKg(Number(v))} />
                <Bar
                  dataKey="kg"
                  name="Entregue (kg)"
                  fill="var(--primary)"
                  radius={[4, 4, 0, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <EstoqueEstimado totalEntregueKg={stats.total} />

        <Card className="p-3 space-y-3">
          <div className="flex items-center gap-2">
            <Search className="h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por motorista, placa ou data…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          {loading ? (
            <p className="text-sm text-muted-foreground p-4 text-center">Carregando…</p>
          ) : filtradas.length === 0 ? (
            <p className="text-sm text-muted-foreground p-4 text-center">
              Nenhuma entrega registrada. Clique em "Nova entrega" para começar.
            </p>
          ) : (
            <div className="space-y-2">
              {filtradas.map((e) => (
                <div
                  key={e.id}
                  className="flex items-center gap-3 p-3 rounded border border-border/60 hover:bg-muted/30"
                >
                  <div className="flex gap-1 shrink-0">
                    {e.documento_url ? (
                      <a
                        href={e.documento_url}
                        target="_blank"
                        rel="noreferrer"
                        title="Foto da nota"
                      >
                        <img
                          src={e.documento_url}
                          alt="nota"
                          className="w-14 h-14 object-cover rounded border"
                          loading="lazy"
                        />
                      </a>
                    ) : (
                      <div className="w-14 h-14 rounded border bg-muted flex items-center justify-center text-muted-foreground">
                        <FileText className="h-5 w-5" />
                      </div>
                    )}
                    {e.foto_caminhao_url ? (
                      <a
                        href={e.foto_caminhao_url}
                        target="_blank"
                        rel="noreferrer"
                        title="Foto do caminhão"
                      >
                        <img
                          src={e.foto_caminhao_url}
                          alt="caminhão"
                          className="w-14 h-14 object-cover rounded border"
                          loading="lazy"
                        />
                      </a>
                    ) : (
                      <div className="w-14 h-14 rounded border bg-muted flex items-center justify-center text-muted-foreground">
                        <Truck className="h-5 w-5" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge>{fmtKg(Number(e.quantidade_kg))}</Badge>
                      <span className="font-medium truncate">{e.motorista || "—"}</span>
                      <Badge variant="outline" className="text-xs">
                        {e.placa || "sem placa"}
                      </Badge>
                    </div>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      {fmtData(e.data + "T00:00")}
                      {e.observacoes ? ` · ${e.observacoes}` : ""}
                    </div>
                  </div>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => delEntrega(e.id)}
                    aria-label={`Excluir a entrega de ${fmtData(e.data + "T00:00")}`}
                    title="Excluir entrega"
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </AppShell>
  );
}

function EntregaForm({
  onSave,
  lote,
}: {
  onSave: (e: Omit<Entrega, "id">) => Promise<void> | void;
  lote: { numero: string; galpao?: string } | null;
}) {
  const idCampo = useId();
  const { fazendaId, codigo } = useFazenda();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState<Omit<Entrega, "id">>({ data: todayISO(), quantidade_kg: 0 });
  const [upNota, setUpNota] = useState(false);
  const [upCam, setUpCam] = useState(false);
  const notaRef = useRef<HTMLInputElement>(null);
  const camRef = useRef<HTMLInputElement>(null);

  async function uploadField(file: File, field: "documento_url" | "foto_caminhao_url") {
    if (!fazendaId || !codigo) return;
    const setUp = field === "documento_url" ? setUpNota : setUpCam;
    setUp(true);
    try {
      const blob = file.type.startsWith("image/") ? await compressFile(file, 1600, 0.85) : file;
      const url = await uploadFotoBlob(blob, fazendaId, codigo);
      setF((prev) => ({ ...prev, [field]: url }));
      toast.success(field === "documento_url" ? "Nota enviada" : "Foto do caminhão enviada");
    } catch (err) {
      toast.error(`Foto não enviada: ${mensagemDeErro(err, "tente de novo.")}`);
    } finally {
      setUp(false);
    }
  }

  function reset() {
    setF({ data: todayISO(), quantidade_kg: 0 });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (!v) reset();
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <Plus className="h-4 w-4 mr-1" /> Nova entrega
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Nova entrega de ração</DialogTitle>
          {lote && (
            <p className="text-xs text-muted-foreground">
              Entra no silo do Lote {lote.numero}
              {lote.galpao ? ` · ${lote.galpao}` : ""}.
            </p>
          )}
        </DialogHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label htmlFor={`${idCampo}-data`}>Data*</Label>
              <Input
                id={`${idCampo}-data`}
                type="date"
                value={f.data}
                onChange={(e) => setF({ ...f, data: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor={`${idCampo}-quantidade`}>Quantidade (kg)*</Label>
              <InputNumero
                id={`${idCampo}-quantidade`}
                value={f.quantidade_kg}
                onValor={(v) => setF((atual) => ({ ...atual, quantidade_kg: Math.max(0, v ?? 0) }))}
                zeroVazio
                milhar
                placeholder="15000"
              />
            </div>
          </div>
          <div>
            <Label htmlFor={`${idCampo}-motorista`}>Motorista</Label>
            <Input
              id={`${idCampo}-motorista`}
              value={f.motorista || ""}
              onChange={(e) => setF({ ...f, motorista: e.target.value })}
              placeholder="Nome do caminhoneiro"
            />
          </div>
          <div>
            <Label htmlFor={`${idCampo}-placa`}>Placa do caminhão</Label>
            <Input
              id={`${idCampo}-placa`}
              value={f.placa || ""}
              onChange={(e) => setF({ ...f, placa: e.target.value.toUpperCase() })}
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              placeholder="ABC1D23"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Card className="p-3 space-y-2">
              <Label className="flex items-center gap-1 text-xs">
                <FileText className="h-3 w-3" /> Foto da nota
              </Label>
              <input
                ref={notaRef}
                type="file"
                accept="image/*,application/pdf"
                capture="environment"
                className="hidden"
                onChange={(e) =>
                  e.target.files?.[0] && uploadField(e.target.files[0], "documento_url")
                }
              />
              {f.documento_url ? (
                <a href={f.documento_url} target="_blank" rel="noreferrer">
                  <img
                    src={f.documento_url}
                    alt="nota"
                    className="w-full h-24 object-cover rounded"
                  />
                </a>
              ) : (
                <div className="w-full h-24 bg-muted rounded flex items-center justify-center text-muted-foreground">
                  <FileText className="h-6 w-6" />
                </div>
              )}
              <Button
                size="sm"
                variant="outline"
                className="w-full"
                onClick={() => notaRef.current?.click()}
                disabled={upNota}
              >
                <Upload className="h-3 w-3 mr-1" />{" "}
                {upNota ? "Enviando…" : f.documento_url ? "Trocar" : "Tirar foto"}
              </Button>
            </Card>

            <Card className="p-3 space-y-2">
              <Label className="flex items-center gap-1 text-xs">
                <Truck className="h-3 w-3" /> Foto do caminhão
              </Label>
              <input
                ref={camRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) =>
                  e.target.files?.[0] && uploadField(e.target.files[0], "foto_caminhao_url")
                }
              />
              {f.foto_caminhao_url ? (
                <a href={f.foto_caminhao_url} target="_blank" rel="noreferrer">
                  <img
                    src={f.foto_caminhao_url}
                    alt="caminhão"
                    className="w-full h-24 object-cover rounded"
                  />
                </a>
              ) : (
                <div className="w-full h-24 bg-muted rounded flex items-center justify-center text-muted-foreground">
                  <ImageIcon className="h-6 w-6" />
                </div>
              )}
              <Button
                size="sm"
                variant="outline"
                className="w-full"
                onClick={() => camRef.current?.click()}
                disabled={upCam}
              >
                <Upload className="h-3 w-3 mr-1" />{" "}
                {upCam ? "Enviando…" : f.foto_caminhao_url ? "Trocar" : "Tirar foto"}
              </Button>
            </Card>
          </div>

          <div>
            <Label htmlFor={`${idCampo}-obs`}>Observações</Label>
            <Textarea
              id={`${idCampo}-obs`}
              rows={2}
              value={f.observacoes || ""}
              onChange={(e) => setF({ ...f, observacoes: e.target.value })}
              placeholder="Opcional"
            />
          </div>
        </div>
        <DialogFooter>
          <Button
            onClick={async () => {
              if (!f.data) return toast.error("Informe a data");
              if (!f.quantidade_kg || f.quantidade_kg <= 0)
                return toast.error("Quantidade inválida");
              await onSave(f);
              setOpen(false);
              reset();
            }}
          >
            Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function exportarRelatorio(entregas: Entrega[]) {
  const doc = protegerTextoPdf(new jsPDF());
  const w = doc.internal.pageSize.getWidth();
  doc.setFillColor(88, 165, 90);
  doc.rect(0, 0, w, 28, "F");
  doc.setTextColor(255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text(identidadeRelatorio().nome, 14, 12);
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text("Relatório de Entregas de Ração", 14, 19);
  doc.text(fmtData(new Date()), w - 14, 12, { align: "right" });
  doc.setTextColor(40);

  const total = entregas.reduce((s, e) => s + Number(e.quantidade_kg || 0), 0);
  doc.setFontSize(11);
  doc.text(`Total geral: ${fmtKg(total)} em ${entregas.length} caminhões`, 14, 38);

  autoTable(doc, {
    startY: 44,
    head: [["Data", "Motorista", "Placa", "Quantidade (kg)", "Obs."]],
    body: entregas
      .slice(0, 300)
      .map((e) => [
        fmtData(e.data + "T00:00"),
        e.motorista || "—",
        e.placa || "—",
        Number(e.quantidade_kg || 0).toLocaleString("pt-BR"),
        e.observacoes || "",
      ]),
    headStyles: { fillColor: [88, 165, 90] },
    styles: { fontSize: 9 },
  });

  const filename = `racao-${todayISO()}.pdf`;
  savePdf(doc, filename, { titulo: "Entregas de Ração", modulo: "racao" });
}

// ===== Estoque estimado de ração baseado em idade/consumo =====
/** Resumo do silo pelo motor compartilhado (o mesmo do Silo ao vivo, da Central e do assistente). */
function EstoqueEstimado({ totalEntregueKg }: { totalEntregueKg: number }) {
  const { lote } = useLoteEmFoco();
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => {
      if (!document.hidden) setTick((t) => t + 1);
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);
  // Uma entrega lançada ou excluída aqui muda o total e relê o silo na hora.
  const { silo, error, carregando } = usePoultryOperation(lote, `${tick}:${totalEntregueKg}`);
  const quando = (d: Date | null) =>
    d
      ? d.toLocaleString("pt-BR", {
          weekday: "short",
          day: "2-digit",
          month: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
        })
      : "—";
  return (
    <Card className="p-4 md:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-bold flex items-center gap-2">
            <Boxes className="h-5 w-5 text-primary" /> Estoque de ração no silo
          </h3>
          <p className="text-xs text-muted-foreground">
            {lote
              ? `Lote ${lote.numero} · mesmo cálculo do Silo ao vivo (entregas, pesagens das aves e do silo, mortalidade e linhagem).`
              : "Cadastre um lote ativo para estimar o estoque."}
          </p>
        </div>
        <Button asChild size="sm">
          <Link to="/silo">Abrir Silo ao vivo</Link>
        </Button>
      </div>
      {error && <p className="mt-3 text-xs text-destructive">{error}</p>}
      {lote && !silo && !error && (
        <p className="mt-3 text-sm text-muted-foreground">
          {carregando
            ? "Calculando o estoque do silo…"
            : "Registre a primeira entrega deste lote para o silo começar a calcular."}
        </p>
      )}
      {silo && (
        <dl className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            {
              t: "Estoque agora",
              v: fmtKg(silo.estoqueAtualKg),
              h: `faixa ${fmtKg(silo.faixa.min)} a ${fmtKg(silo.faixa.max)}`,
            },
            {
              t: "Autonomia",
              v: silo.tRuptura
                ? `${silo.autonomiaDias.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} dias`
                : "mais de 7 dias",
              h: silo.tRuptura
                ? `acaba ${quando(silo.tRuptura)}`
                : "sem ruptura prevista na semana",
            },
            {
              t: "Pedir até",
              v: silo.dataPedido ? quando(silo.dataPedido) : "sem urgência",
              h: `pedido recomendado ${fmtKg(silo.pedidoRecomendadoKg)}`,
            },
            {
              t: "Consumo hoje",
              v: fmtKg(silo.consumoHojeKg),
              h: `entregue no lote ${fmtKg(totalEntregueKg)} · confiança ${silo.confianca}%`,
            },
          ].map((x) => (
            <div key={x.t} className="rounded-xl border border-border bg-muted/30 p-3">
              <dt className="text-[11px] font-semibold uppercase text-muted-foreground">{x.t}</dt>
              <dd className="mt-1 text-lg font-bold leading-tight tabular-nums">{x.v}</dd>
              <dd className="mt-0.5 text-[11px] text-muted-foreground">{x.h}</dd>
            </div>
          ))}
        </dl>
      )}
    </Card>
  );
}
