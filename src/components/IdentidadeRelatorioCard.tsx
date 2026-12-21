import { useEffect, useMemo, useState } from "react";
import { FileText } from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useFazenda } from "@/lib/cloud/fazenda";
import {
  lerIdentidadeSalva,
  linhaPropriedade,
  montarIdentidade,
  salvarIdentidade,
  type IdentidadeSalva,
} from "@/lib/relatorio-identidade";

const CAMPOS = [
  { k: "nome", label: "Nome da propriedade", auto: "Nome da granja no app" },
  { k: "local", label: "Cidade / UF", auto: "Cidade da previsão do tempo" },
  { k: "proprietario", label: "Proprietário ou integrado", auto: "Não imprime se ficar vazio" },
  { k: "responsavel", label: "Responsável", auto: "Seu nome no app" },
] as const;

/** Dados impressos no cabeçalho dos PDFs desta granja (ficam neste aparelho). */
export function IdentidadeRelatorioCard() {
  const { fazendaId, fazendaNome, coords, operador } = useFazenda();
  const [form, setForm] = useState<IdentidadeSalva>({});

  useEffect(() => {
    setForm(lerIdentidadeSalva(fazendaId) ?? {});
  }, [fazendaId]);

  const base = useMemo(
    () => ({ fazendaNome, cidade: coords?.cidade, operador }),
    [fazendaNome, coords?.cidade, operador],
  );
  const automatico = montarIdentidade(null, base);
  const previa = montarIdentidade(form, base);

  const salvar = () => {
    if (!fazendaId) return;
    if (salvarIdentidade(fazendaId, form)) toast.success("Dados dos relatórios salvos");
    else toast.error("Não foi possível salvar neste aparelho.");
  };

  return (
    <Card className="p-5">
      <h2 className="font-display font-semibold text-lg mb-1 flex items-center gap-2">
        <FileText className="h-5 w-5 text-primary" /> Dados nos relatórios (PDF)
      </h2>
      <p className="text-sm text-muted-foreground mb-4">
        Aparecem no cabeçalho e no rodapé dos PDFs. Campo vazio usa o dado automático. Fica salvo
        neste aparelho.
      </p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {CAMPOS.map((c) => (
          <div key={c.k} className="space-y-1.5">
            <Label htmlFor={`rel-${c.k}`}>{c.label}</Label>
            <Input
              id={`rel-${c.k}`}
              value={form[c.k] ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, [c.k]: e.target.value }))}
              placeholder={automatico[c.k] || c.auto}
              autoComplete="off"
              maxLength={80}
            />
          </div>
        ))}
      </div>
      <div className="mt-4 rounded-lg border border-border bg-muted/30 p-3 text-xs">
        <p className="font-semibold text-foreground">{linhaPropriedade(previa)}</p>
        {previa.proprietario && (
          <p className="text-muted-foreground">Proprietário: {previa.proprietario}</p>
        )}
        {previa.responsavel && (
          <p className="text-muted-foreground">Responsável: {previa.responsavel}</p>
        )}
      </div>
      <Button className="mt-4" onClick={salvar} disabled={!fazendaId}>
        Salvar dados dos relatórios
      </Button>
    </Card>
  );
}
