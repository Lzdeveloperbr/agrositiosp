import { useId, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { Input } from "@/components/ui/input";
import { InputNumero } from "@/components/InputNumero";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { FormLote } from "@/lib/lote-form";
import { LINHAGEM_SILO_LABEL, type Linhagem, type Sexo } from "@/lib/silo";

const SEXOS: { v: Sexo; rotulo: string }[] = [
  { v: "misto", rotulo: "Misto" },
  { v: "macho", rotulo: "Macho" },
  { v: "femea", rotulo: "Fêmea" },
];

/** Campos do lote (cadastro e edição). Linhagem e sexo definem as curvas de peso e ração. */
export function CamposLote({
  form,
  setForm,
  hoje,
  permitirFuturo,
}: {
  form: FormLote;
  setForm: Dispatch<SetStateAction<FormLote>>;
  hoje: string;
  /** Lote programado: a entrada pode ficar depois de hoje. */
  permitirFuturo?: boolean;
}) {
  const set = <K extends keyof FormLote>(k: K, v: FormLote[K]) =>
    setForm((f) => ({ ...f, [k]: v }));
  return (
    <div className="grid grid-cols-2 gap-3">
      <Campo label="Número do lote">
        {(id) => (
          <Input
            id={id}
            value={form.numero}
            onChange={(e) => set("numero", e.target.value)}
            placeholder="Ex: 045"
          />
        )}
      </Campo>
      <Campo label="Data de entrada">
        {(id) => (
          <Input
            id={id}
            type="date"
            max={permitirFuturo ? undefined : hoje}
            value={form.dataEntrada}
            onChange={(e) => set("dataEntrada", e.target.value)}
          />
        )}
      </Campo>
      <Campo label="Aves alojadas">
        {(id) => (
          <InputNumero
            id={id}
            value={form.quantidadeInicial}
            onValor={(v) => set("quantidadeInicial", v ?? 0)}
            zeroVazio
            milhar
            placeholder="28000"
          />
        )}
      </Campo>
      <Campo label="Integradora">
        {(id) => (
          <Input
            id={id}
            value={form.integradora}
            onChange={(e) => set("integradora", e.target.value)}
            placeholder="Nome da empresa"
          />
        )}
      </Campo>
      <Campo label="Linhagem">
        {(id) => (
          <Select value={form.linhagem} onValueChange={(v) => set("linhagem", v as Linhagem)}>
            <SelectTrigger id={id}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(Object.keys(LINHAGEM_SILO_LABEL) as Linhagem[]).map((k) => (
                <SelectItem key={k} value={k}>
                  {LINHAGEM_SILO_LABEL[k]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </Campo>
      <Campo label="Sexo">
        {(id) => (
          <Select value={form.sexo} onValueChange={(v) => set("sexo", v as Sexo)}>
            <SelectTrigger id={id}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SEXOS.map((s) => (
                <SelectItem key={s.v} value={s.v}>
                  {s.rotulo}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </Campo>
      <Campo label="Previsão de abate (dias)">
        {(id) => (
          <InputNumero
            id={id}
            value={form.previsaoAbateDias}
            onValor={(v) => set("previsaoAbateDias", v ?? 0)}
            zeroVazio
            inteiro
            placeholder="42"
          />
        )}
      </Campo>
      <Campo label="Galpão (opcional)">
        {(id) => (
          <Input
            id={id}
            value={form.galpao}
            onChange={(e) => set("galpao", e.target.value)}
            placeholder="Ex: 2"
          />
        )}
      </Campo>
      <Campo label="% lucro do granjeiro">
        {(id) => (
          <InputNumero
            id={id}
            value={form.percentualLucro}
            onValor={(v) => set("percentualLucro", v ?? 0)}
            zeroVazio
            placeholder="0"
          />
        )}
      </Campo>
    </div>
  );
}

function Campo({ label, children }: { label: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-xs">
        {label}
      </Label>
      {children(id)}
    </div>
  );
}
