import { createFileRoute } from "@tanstack/react-router";
import type { Tarefa } from "@/lib/types";
import { useId, useMemo, useState, type ReactNode } from "react";
import { AppShell } from "@/components/AppShell";
import { CarregandoDados } from "@/components/CarregandoDados";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { useTarefas } from "@/lib/state";
import { uid } from "@/lib/storage";
import { ListChecks, Pencil, Plus, Trash2, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { fmtData, hojeISO } from "@/lib/data";

export const Route = createFileRoute("/tarefas")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Tarefas — Aviário Pro" },
      {
        name: "description",
        content: "Lista de tarefas da fazenda com prioridade, categoria e vencimento.",
      },
      { property: "og:title", content: "Tarefas — Aviário Pro" },
      {
        property: "og:description",
        content: "Lista de tarefas da fazenda com prioridade, categoria e vencimento.",
      },
    ],
  }),
  component: TarefasPage,
});

const PRIO = { baixa: "secondary", media: "outline", alta: "destructive" } as const;
const PRIO_ROTULO = { baixa: "baixa", media: "média", alta: "alta" } as const;

const FORM_VAZIO = {
  titulo: "",
  descricao: "",
  vencimento: "",
  prioridade: "media" as Tarefa["prioridade"],
  categoria: "geral" as Tarefa["categoria"],
};

function TarefasPage() {
  const [tarefas, setTarefas, estado] = useTarefas();
  const [open, setOpen] = useState(false);
  const [filtro, setFiltro] = useState<"todas" | "pendentes" | "concluidas">("pendentes");

  const [form, setForm] = useState(FORM_VAZIO);
  // Tarefa em edição (null = nova tarefa).
  const [editando, setEditando] = useState<string | null>(null);

  const abrirDialogo = (o: boolean) => {
    setOpen(o);
    if (!o) {
      setEditando(null);
      setForm(FORM_VAZIO);
    }
  };

  const editar = (t: Tarefa) => {
    setEditando(t.id);
    setForm({
      titulo: t.titulo,
      descricao: t.descricao ?? "",
      vencimento: t.vencimento ?? "",
      prioridade: t.prioridade,
      categoria: t.categoria,
    });
    setOpen(true);
  };

  const salvar = () => {
    if (!form.titulo.trim()) {
      toast.error("Informe o título");
      return;
    }
    const dados = {
      titulo: form.titulo.trim(),
      descricao: form.descricao.trim(),
      vencimento: form.vencimento || undefined,
      prioridade: form.prioridade,
      categoria: form.categoria,
    };
    if (editando) {
      setTarefas((p) => p.map((t) => (t.id === editando ? { ...t, ...dados } : t)));
      toast.success("Tarefa atualizada");
    } else {
      setTarefas((p) => [
        { id: uid(), ...dados, concluida: false, criadaEm: new Date().toISOString() },
        ...p,
      ]);
      toast.success("Tarefa criada");
    }
    abrirDialogo(false);
  };

  const toggle = (id: string) =>
    setTarefas((p) => p.map((t) => (t.id === id ? { ...t, concluida: !t.concluida } : t)));
  const remover = (t: Tarefa) => {
    if (!confirm(`Excluir a tarefa "${t.titulo}"?`)) return;
    setTarefas((p) => p.filter((x) => x.id !== t.id));
  };

  const visiveis = useMemo(() => {
    return tarefas
      .filter((t) =>
        filtro === "todas" ? true : filtro === "concluidas" ? t.concluida : !t.concluida,
      )
      .sort((a, b) => {
        if (a.vencimento && b.vencimento) return a.vencimento.localeCompare(b.vencimento);
        if (a.vencimento) return -1;
        if (b.vencimento) return 1;
        return b.criadaEm.localeCompare(a.criadaEm);
      });
  }, [tarefas, filtro]);

  const isVencida = (v?: string) => v && v < hojeISO();

  return (
    <AppShell>
      <div className="space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-3xl md:text-4xl font-display font-bold flex items-center gap-2">
              <ListChecks className="h-8 w-8 text-primary" /> Tarefas
            </h1>
            <p className="text-muted-foreground mt-1">
              Lembretes, vacinas, manutenção e pendências da granja.
            </p>
          </div>
          <Dialog open={open} onOpenChange={abrirDialogo}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-1" /> Nova tarefa
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{editando ? "Editar tarefa" : "Nova tarefa"}</DialogTitle>
              </DialogHeader>
              <div className="space-y-3">
                <Field label="Título *">
                  {(id) => (
                    <Input
                      id={id}
                      value={form.titulo}
                      onChange={(e) => setForm({ ...form, titulo: e.target.value })}
                    />
                  )}
                </Field>
                <Field label="Descrição">
                  {(id) => (
                    <Textarea
                      id={id}
                      rows={2}
                      value={form.descricao}
                      onChange={(e) => setForm({ ...form, descricao: e.target.value })}
                    />
                  )}
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Vencimento">
                    {(id) => (
                      <Input
                        id={id}
                        type="date"
                        value={form.vencimento}
                        onChange={(e) => setForm({ ...form, vencimento: e.target.value })}
                      />
                    )}
                  </Field>
                  <Field label="Prioridade">
                    {(id) => (
                      <Select
                        value={form.prioridade}
                        onValueChange={(v) =>
                          setForm({ ...form, prioridade: v as typeof form.prioridade })
                        }
                      >
                        <SelectTrigger id={id}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="baixa">Baixa</SelectItem>
                          <SelectItem value="media">Média</SelectItem>
                          <SelectItem value="alta">Alta</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  </Field>
                  <Field label="Categoria">
                    {(id) => (
                      <Select
                        value={form.categoria}
                        onValueChange={(v) =>
                          setForm({ ...form, categoria: v as typeof form.categoria })
                        }
                      >
                        <SelectTrigger id={id}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="granja">Granja</SelectItem>
                          <SelectItem value="geral">Geral</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  </Field>
                </div>
              </div>
              <DialogFooter>
                <Button onClick={salvar}>{editando ? "Salvar" : "Criar"}</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </header>

        <div className="flex gap-2">
          <Button
            size="sm"
            variant={filtro === "pendentes" ? "default" : "outline"}
            onClick={() => setFiltro("pendentes")}
          >
            Pendentes
          </Button>
          <Button
            size="sm"
            variant={filtro === "concluidas" ? "default" : "outline"}
            onClick={() => setFiltro("concluidas")}
          >
            Concluídas
          </Button>
          <Button
            size="sm"
            variant={filtro === "todas" ? "default" : "outline"}
            onClick={() => setFiltro("todas")}
          >
            Todas
          </Button>
        </div>

        {visiveis.length === 0 && estado !== "pronto" ? (
          <CarregandoDados estado={estado} texto="Carregando tarefas…" />
        ) : visiveis.length === 0 ? (
          <Card className="p-12 text-center border-dashed">
            <ListChecks className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
            <p className="text-lg font-medium">
              {filtro === "pendentes"
                ? "Nenhuma tarefa pendente"
                : filtro === "concluidas"
                  ? "Nenhuma tarefa concluída"
                  : "Nenhuma tarefa"}
            </p>
          </Card>
        ) : (
          <div className="space-y-2">
            {visiveis.map((t) => {
              const vencida = !t.concluida && isVencida(t.vencimento);
              return (
                <Card
                  key={t.id}
                  className={`p-3 flex items-start gap-3 ${vencida ? "border-destructive/40" : ""}`}
                  style={{ background: "var(--gradient-surface)" }}
                >
                  <Checkbox
                    checked={t.concluida}
                    onCheckedChange={() => toggle(t.id)}
                    aria-label={
                      t.concluida ? `Reabrir a tarefa ${t.titulo}` : `Concluir a tarefa ${t.titulo}`
                    }
                    className="toque mt-0.5 h-5 w-5"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p
                        className={`font-medium text-sm ${t.concluida ? "line-through text-muted-foreground" : ""}`}
                      >
                        {t.titulo}
                      </p>
                      <Badge variant={PRIO[t.prioridade]} className="text-[10px]">
                        {PRIO_ROTULO[t.prioridade] ?? t.prioridade}
                      </Badge>
                      <Badge variant="outline" className="text-[10px] capitalize">
                        {t.categoria}
                      </Badge>
                      {vencida && (
                        <Badge
                          variant="destructive"
                          className="text-[10px] flex gap-1 items-center"
                        >
                          <AlertCircle className="h-3 w-3" /> vencida
                        </Badge>
                      )}
                    </div>
                    {t.descricao && (
                      <p className="text-xs text-muted-foreground mt-0.5">{t.descricao}</p>
                    )}
                    {t.vencimento && (
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        📅 {fmtData(t.vencimento)}
                      </p>
                    )}
                  </div>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`Editar tarefa ${t.titulo}`}
                    onClick={() => editar(t)}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`Excluir tarefa ${t.titulo}`}
                    onClick={() => remover(t)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}

function Field({ label, children }: { label: string; children: (id: string) => ReactNode }) {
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
