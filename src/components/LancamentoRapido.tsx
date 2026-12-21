import { useEffect, useId, useState } from "react";
import { useRouter, useRouterState } from "@tanstack/react-router";
import { Droplets, Loader2, Minus, Plus, Save, Thermometer, Wheat } from "lucide-react";
import { toast } from "sonner";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { InputNumero } from "@/components/InputNumero";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useLoteEmFoco } from "@/lib/lote-foco";
import { useFazenda } from "@/lib/cloud/fazenda";
import { addDias, diffDias, hojeISO } from "@/lib/data";
import {
  enfileirar,
  lerFila,
  mesclarForms,
  salvarFila,
  sincronizarFila,
} from "@/lib/fila-lancamentos";
import {
  mesclarEntry,
  patchMedicao,
  validarLancamento,
  CAMPOS_MEDICAO,
  type FormLancamento,
} from "@/lib/lancamento-rapido";

const EVENTO_ABRIR = "lancamento-rapido:abrir";
export const EVENTO_SALVO = "lancamento-rapido:salvo";
/** Abre o painel; com `loteId`, já seleciona esse lote. */
export const abrirLancamentoRapido = (loteId?: string) =>
  window.dispatchEvent(
    new CustomEvent(EVENTO_ABRIR, { detail: typeof loteId === "string" ? loteId : null }),
  );

const vazio = (data: string): FormLancamento => ({
  data,
  mortalidade: null,
  eliminados: null,
  pesoMedioG: null,
  temperatura_c: null,
  umidade_pct: null,
  consumo_agua_l: null,
  consumo_racao_kg: null,
  uniformidade_pct: null,
  observacoes: "",
});

/** Painel de lançamento do dia: baixas, peso e medições do galpão em um só lugar. */
export function LancamentoRapido() {
  const idCampo = useId();
  // Abre no lote em foco; dentro do painel dá para trocar de lote sem mudar o foco das telas.
  const { lote: loteFoco, ativos } = useLoteEmFoco();
  const { client, fazendaId, operador } = useFazenda();
  const [open, setOpen] = useState(false);
  const [loteId, setLoteId] = useState<string | null>(null);
  const lote = ativos.find((l) => l.id === loteId) ?? loteFoco ?? null;
  const hoje = hojeISO();
  const [form, setForm] = useState<FormLancamento>(() => vazio(hoje));
  const [existente, setExistente] = useState<Record<string, unknown> | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    const abrir = (e: Event) => {
      const id = (e as CustomEvent<string | null>).detail;
      setLoteId(id || null);
      setForm(vazio(hojeISO()));
      setOpen(true);
    };
    window.addEventListener(EVENTO_ABRIR, abrir);
    return () => window.removeEventListener(EVENTO_ABRIR, abrir);
  }, []);

  // "?lancar" no endereço (atalho do ícone, aviso tocado) abre o painel e sai do endereço, para
  // voltar ou recarregar não abrir de novo.
  const router = useRouter();
  const busca = useRouterState({ select: (s) => s.location.searchStr });
  useEffect(() => {
    const params = new URLSearchParams(busca);
    if (!params.has("lancar")) return;
    abrirLancamentoRapido(params.get("lancar") || undefined);
    params.delete("lancar");
    const resto = params.toString();
    router.history.replace(`${window.location.pathname}${resto ? `?${resto}` : ""}`);
  }, [busca, router]);

  // Preenche com o que já existe na data (corrigir o mesmo dia sem duplicar).
  useEffect(() => {
    if (!open || !lote) return;
    let cancel = false;
    const e = lote.entries.find((x) => x.date === form.data);
    setForm((f) => ({
      ...vazio(f.data),
      mortalidade: e ? Number(e.mortalidade) || 0 : null,
      eliminados: e?.eliminados ?? null,
      pesoMedioG: e?.pesoMedioG ?? null,
      observacoes: e?.observacoes ?? "",
    }));
    setExistente(null);
    setCarregando(true);
    void client
      .from("lote_medicoes")
      .select("*")
      .eq("lote_id", lote.id)
      .eq("data", form.data)
      .maybeSingle()
      .then(({ data }) => {
        if (cancel) return;
        setExistente(data ?? null);
        if (data)
          setForm((f) => {
            const n = { ...f };
            for (const k of CAMPOS_MEDICAO)
              n[k] = data[k] === null || data[k] === undefined ? null : Number(data[k]);
            return n;
          });
        // Lançamento ainda não enviado (sem sinal) aparece por cima do que está na nuvem.
        const pendente = fazendaId
          ? lerFila(fazendaId).find((x) => x.loteId === lote.id && x.form.data === form.data)
          : null;
        if (pendente) setForm((f) => mesclarForms(f, pendente.form));
        setCarregando(false);
      });
    return () => {
      cancel = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, lote?.id, form.data, client]);

  const set = <K extends keyof FormLancamento>(k: K, v: FormLancamento[K]) =>
    setForm((f) => ({ ...f, [k]: v }));
  const numero = (k: keyof FormLancamento) => (v: number | null) => set(k, v as never);

  async function salvar() {
    if (!lote || !fazendaId) return;
    const erros = validarLancamento(form, lote, hoje);
    if (erros.length) return toast.error(erros[0]);
    const nadaMudou =
      !mesclarEntry(lote.entries ?? [], form).mudou &&
      Object.entries(patchMedicao(form)).every(
        ([k, v]) => existente && existente[k] !== null && Number(existente[k]) === v,
      );
    if (nadaMudou) {
      toast.info("Nada mudou nesta data.");
      return setOpen(false);
    }
    setSalvando(true);
    // Sempre passa pela fila: grava no aparelho primeiro e envia em seguida.
    const item = { loteId: lote.id, loteNumero: lote.numero, form };
    salvarFila(fazendaId, enfileirar(lerFila(fazendaId), item));
    const rotulo = `Lote ${lote.numero} · D${diffDias(lote.dataEntrada, form.data)}`;
    try {
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        toast.warning(`${rotulo} salvo no aparelho`, {
          description: "Sem internet. Será enviado automaticamente quando o sinal voltar.",
        });
      } else {
        const r = await sincronizarFila(client, fazendaId, operador || null);
        const recusado = r.recusados.find((x) => x.loteId === lote.id && x.form.data === form.data);
        if (recusado) toast.error(recusado.erro ?? "Lançamento recusado.");
        else if (lerFila(fazendaId).some((x) => x.loteId === lote.id && x.form.data === form.data))
          toast.warning(`${rotulo} salvo no aparelho`, {
            description: "Conexão instável. O envio será repetido automaticamente.",
          });
        else toast.success(`${rotulo} registrado`);
      }
      window.dispatchEvent(new CustomEvent(EVENTO_SALVO));
      setOpen(false);
    } finally {
      setSalvando(false);
    }
  }

  const ontem = addDias(hoje, -1);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent
        side="bottom"
        className="max-h-[92dvh] overflow-y-auto rounded-t-2xl p-0 pb-[env(safe-area-inset-bottom)] sm:mx-auto sm:max-w-xl"
      >
        <SheetHeader className="border-b border-border p-4 text-left">
          <SheetTitle>Lançamento do dia</SheetTitle>
          <SheetDescription>
            {lote
              ? `Lote ${lote.numero}${lote.galpao ? ` · ${lote.galpao}` : ""} · D${Math.max(0, diffDias(lote.dataEntrada, form.data))}`
              : "Nenhum lote ativo"}
          </SheetDescription>
        </SheetHeader>
        {!lote ? (
          <p className="p-4 text-sm text-muted-foreground">
            Cadastre um lote para lançar os dados do dia.
          </p>
        ) : (
          <div className="space-y-5 p-4">
            <div className="flex flex-wrap gap-2">
              {ativos.length > 1 &&
                ativos.map((l) => (
                  <Chip key={l.id} ativo={l.id === lote.id} onClick={() => setLoteId(l.id)}>
                    Lote {l.numero}
                  </Chip>
                ))}
              <Chip ativo={form.data === hoje} onClick={() => set("data", hoje)}>
                Hoje
              </Chip>
              {ontem >= lote.dataEntrada && (
                <Chip ativo={form.data === ontem} onClick={() => set("data", ontem)}>
                  Ontem
                </Chip>
              )}
              <Input
                type="date"
                value={form.data}
                min={lote.dataEntrada}
                max={hoje}
                onChange={(e) => e.target.value && set("data", e.target.value)}
                className="h-9 w-auto"
              />
              {carregando && (
                <Loader2 className="h-4 w-4 animate-spin self-center text-muted-foreground" />
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Stepper
                label="Mortalidade"
                valor={form.mortalidade}
                on={(v) => set("mortalidade", v)}
              />
              <Stepper
                label="Eliminados"
                valor={form.eliminados}
                on={(v) => set("eliminados", v)}
              />
            </div>

            <fieldset className="grid grid-cols-2 gap-3">
              <legend className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase text-muted-foreground">
                <Thermometer className="h-3.5 w-3.5" /> Dentro do galpão
              </legend>
              <Campo label="Temperatura (°C)" v={form.temperatura_c} on={numero("temperatura_c")} />
              <Campo label="Umidade (%)" v={form.umidade_pct} on={numero("umidade_pct")} />
            </fieldset>

            <fieldset className="grid grid-cols-2 gap-3">
              <legend className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase text-muted-foreground">
                <Droplets className="h-3.5 w-3.5" /> Consumo do dia
              </legend>
              <Campo
                label="Água (L)"
                v={form.consumo_agua_l}
                on={numero("consumo_agua_l")}
                milhar
              />
              <Campo
                label="Ração (kg)"
                v={form.consumo_racao_kg}
                on={numero("consumo_racao_kg")}
                icon={Wheat}
                milhar
              />
            </fieldset>

            <div className="grid grid-cols-2 gap-3">
              <Campo label="Peso médio (g)" v={form.pesoMedioG} on={numero("pesoMedioG")} milhar />
              <Campo
                label="Uniformidade (%)"
                v={form.uniformidade_pct}
                on={numero("uniformidade_pct")}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor={`${idCampo}-obs`} className="text-xs">
                Observações
              </Label>
              <Textarea
                id={`${idCampo}-obs`}
                rows={2}
                value={form.observacoes}
                onChange={(e) => set("observacoes", e.target.value)}
                placeholder="Ex.: troca de ração, vacina, ajuste de cortina…"
              />
            </div>

            <p className="text-[11px] text-muted-foreground">
              Campos vazios não são alterados. Deixe a mortalidade em “—” se ainda não contou as
              aves; use 0 só quando não houve baixas.
            </p>

            <Button className="h-12 w-full text-base" onClick={salvar} disabled={salvando}>
              {salvando ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Save className="h-5 w-5" />
              )}{" "}
              Salvar lançamento
            </Button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

function Chip({
  ativo,
  onClick,
  children,
}: {
  ativo: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-9 rounded-full border px-3.5 text-sm font-semibold transition-colors ${ativo ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:border-primary/50"}`}
    >
      {children}
    </button>
  );
}

function Stepper({
  label,
  valor,
  on,
}: {
  label: string;
  valor: number | null;
  on: (v: number | null) => void;
}) {
  return (
    <div className="rounded-xl border border-border p-3">
      <p className="text-xs font-semibold text-muted-foreground">{label}</p>
      <div className="mt-2 flex items-center justify-between gap-2">
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="h-11 w-11 rounded-full"
          aria-label={`Diminuir ${label}`}
          onClick={() => on(Math.max(0, (valor ?? 1) - 1))}
        >
          <Minus className="h-5 w-5" />
        </Button>
        <input
          inputMode="numeric"
          aria-label={label}
          className="w-14 bg-transparent text-center text-3xl font-extrabold tabular-nums outline-none"
          value={valor ?? ""}
          placeholder="—"
          onChange={(e) =>
            on(e.target.value === "" ? null : Math.max(0, Math.floor(Number(e.target.value) || 0)))
          }
        />
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="h-11 w-11 rounded-full"
          aria-label={`Aumentar ${label}`}
          onClick={() => on((valor ?? 0) + 1)}
        >
          <Plus className="h-5 w-5" />
        </Button>
      </div>
    </div>
  );
}

function Campo({
  label,
  v,
  on,
  icon: Icon,
  milhar,
}: {
  label: string;
  v: number | null;
  on: (v: number | null) => void;
  icon?: typeof Wheat;
  /** kg, g e litros: "3.250" é três mil duzentos e cinquenta. */
  milhar?: boolean;
}) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="flex items-center gap-1 text-xs">
        {Icon && <Icon className="h-3 w-3" />}
        {label}
      </Label>
      <InputNumero
        id={id}
        value={v}
        onValor={on}
        milhar={milhar}
        placeholder="—"
        className="h-11 text-base"
      />
    </div>
  );
}
