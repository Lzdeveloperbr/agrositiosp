import { useEffect, useState, type ComponentProps } from "react";
import { Input } from "@/components/ui/input";
import { lerCampoNumero, numeroParaCampo } from "@/lib/numeros";

type Props = Omit<ComponentProps<typeof Input>, "type" | "value" | "onChange" | "defaultValue"> & {
  value: number | null | undefined;
  /** Recebe o número digitado, ou null com o campo vazio. */
  onValor: (v: number | null) => void;
  /** Só inteiros: abre o teclado numérico sem vírgula. */
  inteiro?: boolean;
  /** Grandeza grande (kg, g, litros, aves, reais): "3.250" vale três mil duzentos e cinquenta. */
  milhar?: boolean;
  /** Zero é "não informado": o campo aparece vazio e pode ser apagado sem o 0 voltar. */
  zeroVazio?: boolean;
};

function textoDoValor(v: number | null | undefined, zeroVazio?: boolean): string {
  return zeroVazio && v === 0 ? "" : numeroParaCampo(v);
}

/**
 * Campo numérico para o teclado brasileiro. O input type="number" do navegador descarta a
 * vírgula ("27,5" vira 275); aqui o texto fica como foi digitado e só o número vai para o estado.
 */
export function InputNumero({ value, onValor, inteiro, milhar, zeroVazio, ...rest }: Props) {
  const [texto, setTexto] = useState(() => textoDoValor(value, zeroVazio));
  useEffect(() => {
    // Valor trocado por fora (outro lote, formulário limpo): mostra o novo. Se o número é o
    // mesmo, mantém o texto, para não apagar "2," ou "0," no meio da digitação.
    setTexto((t) => {
      const lido = lerCampoNumero(t, milhar);
      const atual = value ?? null;
      const igual = zeroVazio ? (lido ?? 0) === (atual ?? 0) : lido === atual;
      return igual ? t : textoDoValor(value, zeroVazio);
    });
  }, [value, milhar, zeroVazio]);
  return (
    <Input
      {...rest}
      type="text"
      inputMode={inteiro ? "numeric" : "decimal"}
      autoComplete="off"
      value={texto}
      onChange={(e) => {
        setTexto(e.target.value);
        onValor(lerCampoNumero(e.target.value, milhar));
      }}
    />
  );
}
