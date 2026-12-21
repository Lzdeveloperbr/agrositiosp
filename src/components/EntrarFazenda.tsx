import { useId, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { importarGranja } from "@/lib/importar-granja.functions";
import { copiarGranjaAntiga, ehBancoAntigo } from "@/lib/granja-antiga";
import { useFazenda } from "@/lib/cloud/fazenda";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CloudDownload, Copy, RefreshCw, Upload, Users } from "lucide-react";
import { gerarCodigoAcessoSeguro } from "@/lib/codigo-fazenda";
import { toast } from "sonner";
import logoUrl from "@/assets/logo-aviario-pro.webp";
import { qtd } from "@/lib/numeros";
import { mensagemDeErro } from "@/lib/erros";

/** `onVoltar`: volta para a apresentação do app (quando a tela veio de lá). */
export function EntrarFazenda({ onVoltar }: { onVoltar?: () => void } = {}) {
  const { entrar, criar, setOperador } = useFazenda();
  const [modo, setModo] = useState<"entrar" | "criar">("entrar");
  const [codigo, setCodigo] = useState("");
  const [nome, setNome] = useState("");
  const [operador, setOp] = useState("");
  const idCampo = useId();
  const [loading, setLoading] = useState(false);
  const importar = useServerFn(importarGranja);
  const arquivo = useRef<HTMLInputElement>(null);
  const [importando, setImportando] = useState(false);

  const gerarCodigo = () => {
    try {
      setCodigo(gerarCodigoAcessoSeguro());
    } catch {
      toast.error("Não foi possível gerar um código seguro neste dispositivo.");
    }
  };

  const copiarCodigo = async () => {
    try {
      await navigator.clipboard.writeText(codigo);
      toast.success("Código copiado. Guarde e compartilhe somente com quem deve acessar a granja.");
    } catch {
      toast.error("Não foi possível copiar. Selecione o código e copie manualmente.");
    }
  };

  // Cópia baixada no app antigo (Backup → Baixar cópia): cria a granja aqui com o mesmo código.
  const importarCopia = async (origem: File | "antigo" | undefined) => {
    if (!origem) return;
    if (origem === "antigo" && !codigo.trim()) {
      toast.error("Digite o código da granja no app antigo");
      return;
    }
    if (!operador.trim()) {
      toast.error("Diga seu nome antes de importar");
      return;
    }
    setImportando(true);
    try {
      const copia =
        origem === "antigo"
          ? await copiarGranjaAntiga(codigo, () => setImportando(true))
          : await origem.text();
      const r = await importar({ data: { copia } });
      setOperador(operador.trim());
      const total = Object.values(r.importadas).reduce((a, b) => a + b, 0);
      const falhas = Object.keys(r.falhas).length;
      const entrou = await entrar(r.codigo);
      if (!entrou.ok)
        throw new Error(entrou.erro || "Granja importada, mas não foi possível entrar.");
      if (falhas)
        toast.warning(
          `${r.nome} importada com ${qtd(total, "registro", "registros")}. ${qtd(falhas, "parte não veio", "partes não vieram")}.`,
        );
      else toast.success(`${r.nome} importada: ${total} registros. Código ${r.codigo}.`);
    } catch (e) {
      toast.error(mensagemDeErro(e, "Não foi possível importar a cópia."));
    } finally {
      setImportando(false);
      if (arquivo.current) arquivo.current.value = "";
    }
  };

  const submit = async () => {
    if (!operador.trim()) {
      toast.error("Diga seu nome");
      return;
    }
    if (!codigo.trim()) {
      toast.error("Informe o código da granja");
      return;
    }
    setLoading(true);
    setOperador(operador.trim());
    const r =
      modo === "entrar" ? await entrar(codigo) : await criar(nome || "Minha Granja", codigo);
    setLoading(false);
    if (!r.ok) {
      toast.error(r.erro || "Erro");
      return;
    }
    toast.success(
      modo === "entrar" ? `Bem-vindo a ${("nome" in r && r.nome) || "granja"}` : "Granja criada",
    );
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-background">
      <Card className="w-full max-w-md p-6 sm:p-8 space-y-6 border-border">
        <div className="flex flex-col items-center text-center gap-2">
          <img
            src={logoUrl}
            alt="Aviário Pro"
            width={160}
            height={160}
            className="h-36 w-36 object-contain"
          />
          <h1 className="font-display text-4xl">
            AVIÁRIO <span className="text-primary">PRO</span>
          </h1>
          <p className="text-[11px] uppercase tracking-[0.24em] text-muted-foreground font-semibold">
            Gestão profissional de frango de corte
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-secondary/60 border border-border">
          <Button
            variant={modo === "entrar" ? "default" : "ghost"}
            onClick={() => setModo("entrar")}
            className="h-10 rounded-md"
          >
            Entrar
          </Button>
          <Button
            variant={modo === "criar" ? "default" : "ghost"}
            onClick={() => {
              setModo("criar");
              gerarCodigo();
            }}
            className="h-10 rounded-md"
          >
            Criar granja
          </Button>
        </div>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label
              htmlFor={`${idCampo}-nome`}
              className="text-xs font-medium flex items-center gap-1.5 text-muted-foreground"
            >
              <Users className="h-3.5 w-3.5" /> Seu nome
            </Label>
            <Input
              id={`${idCampo}-nome`}
              autoComplete="given-name"
              value={operador}
              onChange={(e) => setOp(e.target.value)}
              placeholder="Ex: João"
              className="h-12"
            />
          </div>

          {modo === "criar" && (
            <div className="space-y-1.5">
              <Label
                htmlFor={`${idCampo}-granja`}
                className="text-xs font-medium text-muted-foreground"
              >
                Nome da granja
              </Label>
              <Input
                id={`${idCampo}-granja`}
                autoComplete="organization"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Ex: Granja Boa Vista"
                className="h-12"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <Label
              htmlFor={`${idCampo}-codigo`}
              className="text-xs font-medium text-muted-foreground"
            >
              {modo === "criar" ? "Código seguro da granja" : "Código da granja"}
            </Label>
            <Input
              id={`${idCampo}-codigo`}
              // O teclado do celular não deve corrigir nem completar o código.
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="characters"
              spellCheck={false}
              value={codigo}
              onChange={(e) => setCodigo(e.target.value.toUpperCase())}
              readOnly={modo === "criar"}
              placeholder={modo === "criar" ? "Gere um código seguro" : "Digite seu código"}
              className="uppercase tracking-[0.16em] font-mono h-12 text-center text-base"
            />
            <p className="text-[11px] text-muted-foreground/80 pt-0.5">
              {modo === "entrar"
                ? "Use o mesmo código combinado com sua família."
                : "Código aleatório de 128 bits. Copie e compartilhe apenas com quem deve acessar a granja."}
            </p>
            {modo === "criar" && (
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" onClick={gerarCodigo}>
                  <RefreshCw className="h-4 w-4" /> Gerar outro
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={copiarCodigo}
                  disabled={!codigo}
                >
                  <Copy className="h-4 w-4" /> Copiar código
                </Button>
              </div>
            )}
          </div>
        </div>

        <Button
          className="w-full h-12 text-base font-bold"
          size="lg"
          onClick={submit}
          disabled={loading}
        >
          {loading ? "..." : modo === "entrar" ? "Entrar na granja →" : "Criar granja →"}
        </Button>

        <div className="rounded-lg border border-dashed border-border p-3 text-center">
          <input
            ref={arquivo}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => importarCopia(e.target.files?.[0])}
          />
          {!ehBancoAntigo() && (
            <Button
              variant="outline"
              size="sm"
              className="mb-1 w-full"
              disabled={importando}
              onClick={() => importarCopia("antigo")}
            >
              <CloudDownload className="h-4 w-4" />
              {importando ? "Trazendo a granja..." : "Trazer minha granja do app antigo"}
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            disabled={importando}
            onClick={() => arquivo.current?.click()}
          >
            <Upload className="h-4 w-4" />
            Importar arquivo de cópia
          </Button>
          <p className="text-[11px] text-muted-foreground">
            {ehBancoAntigo()
              ? "Tem um arquivo de cópia da granja? Importe aqui."
              : "Já usava o Aviário Pro? Digite seu nome e o código da granja acima e toque em Trazer minha granja. Tudo vem com o mesmo código."}
          </p>
        </div>

        <p className="text-center text-[10px] uppercase tracking-[0.28em] text-muted-foreground/60">
          Manejo · Nutrição · Sanidade · Resultados
        </p>
        {onVoltar && (
          <Button variant="ghost" size="sm" className="w-full" onClick={onVoltar}>
            ← Conhecer o Aviário Pro
          </Button>
        )}
        <p className="text-center text-xs text-muted-foreground">
          Ao entrar, você concorda com a{" "}
          <a href="/privacidade" className="text-primary underline">
            política de privacidade
          </a>
          .
        </p>
      </Card>
    </div>
  );
}
