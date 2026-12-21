import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useNavigate } from "@tanstack/react-router";
import { AlertTriangle, Download, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useFazenda } from "@/lib/cloud/fazenda";
import { excluirGranja } from "@/lib/granja-exclusao.functions";
import { baixarCopiaGranja } from "@/lib/exportar-granja";
import { mensagemDeErro } from "@/lib/erros";

/** Remove do aparelho o que pertence à granja apagada (fila, rascunhos, preferências). */
function limparAparelho(fazendaId: string) {
  try {
    const chaves: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (
        k &&
        (k.includes(fazendaId) ||
          /^(pesagem-rascunho|planejamento-abate|racao-fases|granja):/.test(k))
      )
        chaves.push(k);
    }
    chaves.forEach((k) => localStorage.removeItem(k));
  } catch {
    /* sem armazenamento: nada a limpar */
  }
}

export function ExcluirGranjaCard() {
  const { client, fazendaId, fazendaNome, codigo, sair } = useFazenda();
  const excluir = useServerFn(excluirGranja);
  const navigate = useNavigate();
  const [nome, setNome] = useState("");
  const [ciente, setCiente] = useState(false);
  const [baixando, setBaixando] = useState(false);
  const [excluindo, setExcluindo] = useState(false);

  if (!fazendaId || !codigo) return null;
  const confere =
    nome.trim().toLowerCase() === (fazendaNome ?? "").trim().toLowerCase() && nome.trim() !== "";

  async function baixar() {
    setBaixando(true);
    try {
      await baixarCopiaGranja(client, { id: fazendaId!, nome: fazendaNome, codigo });
      toast.success("Cópia dos dados baixada");
    } finally {
      setBaixando(false);
    }
  }

  async function confirmar() {
    if (!confere || !ciente) return;
    setExcluindo(true);
    try {
      await excluir({ data: { codigo: codigo!, confirmacao: nome } });
      limparAparelho(fazendaId!);
      toast.success("Granja e dados excluídos.");
      sair();
      void navigate({ to: "/" });
    } catch (e) {
      toast.error(mensagemDeErro(e, "Não foi possível excluir."));
    } finally {
      setExcluindo(false);
    }
  }

  return (
    <Card className="space-y-4 border-destructive/40 p-5">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
        <div>
          <p className="text-lg font-bold">Excluir esta granja agora</p>
          <p className="text-sm text-muted-foreground">
            Apaga <strong>{fazendaNome}</strong> e os dados armazenados no Aviário Pro para todas as
            pessoas que usam o código <strong>{codigo}</strong>. Cópias baixadas ou enviadas para
            OneDrive/Google Drive não são apagadas automaticamente; remova-as também nesses locais.
            Não tem como desfazer.
          </p>
        </div>
      </div>

      <div className="space-y-2">
        <p className="text-sm font-semibold">1. Guarde uma cópia (recomendado)</p>
        <Button variant="outline" onClick={baixar} disabled={baixando}>
          {baixando ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Download className="h-4 w-4" />
          )}{" "}
          Baixar cópia dos dados
        </Button>
      </div>

      <div className="space-y-2">
        <Label htmlFor="confirma-nome" className="text-sm font-semibold">
          2. Digite o nome da granja para confirmar:{" "}
          <span className="font-bold">{fazendaNome}</span>
        </Label>
        <Input
          id="confirma-nome"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          placeholder={fazendaNome ?? ""}
          autoComplete="off"
        />
      </div>

      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          className="mt-1 h-4 w-4"
          checked={ciente}
          onChange={(e) => setCiente(e.target.checked)}
        />
        Entendo que todos os lotes, lançamentos, fotos e o histórico da granja serão apagados para
        todos e não poderão ser recuperados.
      </label>

      <Button
        variant="destructive"
        className="h-12 w-full"
        disabled={!confere || !ciente || excluindo}
        onClick={confirmar}
      >
        {excluindo ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}{" "}
        Excluir granja definitivamente
      </Button>
    </Card>
  );
}
