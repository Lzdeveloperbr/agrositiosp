import { Children, Fragment, cloneElement, isValidElement, useId, type ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { Select, SelectTrigger } from "@/components/ui/select";
import { cn } from "@/lib/utils";

type ComId = { id?: string; children?: ReactNode };

/** Dá ao campo o id para onde o rótulo aponta; no Select, o id vai para o SelectTrigger. */
function ligarCampo(filho: ReactNode, id: string): { campo: ReactNode; alvo?: string } {
  if (!isValidElement<ComId>(filho) || filho.type === Fragment) return { campo: filho };
  if (filho.type === Select) {
    const gatilho = Children.toArray(filho.props.children).find(
      (c) => isValidElement<ComId>(c) && c.type === SelectTrigger,
    );
    if (!isValidElement<ComId>(gatilho)) return { campo: filho };
    const alvo = gatilho.props.id ?? id;
    const filhos = Children.map(filho.props.children, (c) =>
      isValidElement<ComId>(c) && c.type === SelectTrigger ? cloneElement(c, { id: alvo }) : c,
    );
    return { campo: cloneElement(filho, undefined, filhos), alvo };
  }
  const alvo = filho.props.id ?? id;
  return { campo: cloneElement(filho, { id: alvo }), alvo };
}

/**
 * Rótulo e campo juntos, ligados: tocar no nome foca o campo e leitores de tela o anunciam.
 * Recebe um único campo (Input, InputNumero, Textarea ou Select).
 */
export function CampoRotulado({
  label,
  children,
  className,
  labelClassName = "text-xs",
}: {
  label: ReactNode;
  children: ReactNode;
  className?: string;
  labelClassName?: string;
}) {
  const id = useId();
  const { campo, alvo } = ligarCampo(children, id);
  return (
    <div className={cn("space-y-1", className)}>
      <Label htmlFor={alvo} className={labelClassName}>
        {label}
      </Label>
      {campo}
    </div>
  );
}
