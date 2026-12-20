import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useFazenda } from "@/lib/cloud/fazenda";
import { Database, Download, Cloud, Users, Copy, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { baixarCopiaGranja } from "@/lib/exportar-granja";
import { gerarCodigoAcessoSeguro } from "@/lib/codigo-fazenda";
import { IdentidadeRelatorioCard } from "@/components/IdentidadeRelatorioCard";

export const Route = createFileRoute("/backup")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Dados e acesso da granja — Aviário Pro" },
      {
        name: "description",
        content:
          "Compartilhe o código de acesso, ajuste os dados dos relatórios e baixe uma cópia dos dados da granja.",
      },
      { property: "og:title", content: "Dados e acesso da granja — Aviário Pro" },
      {
        property: "og:description",
        content:
          "Compartilhe o código de acesso, ajuste os dados dos relatórios e baixe uma cópia dos dados da granja.",
      },
    ],
  }),
  component: BackupPage,
});

function BackupPage() {
  const { client, fazendaId, fazendaNome, codigo, rotacionarCodigo } = useFazenda();
  const [novoCodigo, setNovoCodigo] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [rotacionando, setRotacionando] = useState(false);

  const prepararRotacao = () => {
    try {
      setNovoCodigo(gerarCodigoAcessoSeguro());
      setConfirmacao("");
    } catch {
      toast.error("Não foi possível gerar um código seguro neste dispositivo.");
    }
  };

  const cancelarRotacao = () => {
    setNovoCodigo("");
    setConfirmacao("");
  };

  const confirmarRotacao = async () => {
    if (
      !novoCodigo ||
      confirmacao.trim().toLowerCase() !== (fazendaNome ?? "").trim().toLowerCase()
    ) {
      toast.error("Digite o nome exato da granja para confirmar.");
      return;
    }
    setRotacionando(true);
    try {
      const resultado = await rotacionarCodigo(novoCodigo, confirmacao);
      if (!resultado.ok) {
        toast.error(resultado.erro ?? "Não foi possível trocar o código.");
        return;
      }
      cancelarRotacao();
      toast.success("Código trocado. Compartilhe o novo código com todos os membros autorizados.");
    } finally {
      setRotacionando(false);
    }
  };

  const exportar = async () => {
    if (!fazendaId) return;
    await baixarCopiaGranja(client, { id: fazendaId, nome: fazendaNome, codigo });
    toast.success("Backup baixado");
  };

  const copiarCodigo = async () => {
    if (!codigo) return;
    try {
      await navigator.clipboard.writeText(codigo);
      toast.success("Código copiado");
    } catch {
      toast.error("Não foi possível copiar. Selecione o código e copie manualmente.");
    }
  };

  const copiarNovoCodigo = async () => {
    if (!novoCodigo) return;
    try {
      await navigator.clipboard.writeText(novoCodigo);
      toast.success("Novo código copiado");
    } catch {
      toast.error("Não foi possível copiar. Selecione o código e copie manualmente.");
    }
  };

  return (
    <AppShell>
      <div className="space-y-6 max-w-2xl">
        <header>
          <h1 className="text-3xl md:text-4xl font-display font-bold flex items-center gap-2">
            <Database className="h-8 w-8 text-primary" /> Dados e acesso
          </h1>
          <p className="text-muted-foreground mt-1">
            Código da equipe, dados impressos nos relatórios e cópia de segurança.
          </p>
        </header>

        <Card className="p-5" style={{ background: "var(--gradient-surface)" }}>
          <h2 className="font-display font-semibold text-lg mb-2 flex items-center gap-2">
            <Cloud className="h-5 w-5 text-primary" /> Sincronização
          </h2>
          <p className="text-sm text-muted-foreground">
            Tudo o que alguém da equipe registrar aparece em tempo real para os outros. Não precisa
            exportar nem importar nada entre celulares.
          </p>
        </Card>

        <Card className="p-5">
          <h2 className="font-display font-semibold text-lg mb-3 flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" /> Convidar a equipe
          </h2>
          <p className="text-sm text-muted-foreground mb-3">
            Compartilhe este código. Quem tiver o código vê e edita os mesmos dados:
          </p>
          <div className="flex items-center gap-2 bg-muted/40 rounded-lg p-3">
            <span className="font-mono text-2xl font-bold tracking-wider flex-1">{codigo}</span>
            <Button size="sm" variant="outline" onClick={copiarCodigo}>
              <Copy className="h-4 w-4 mr-1" /> Copiar
            </Button>
          </div>
          <p className="text-xs text-muted-foreground mt-3">
            Eles abrem o app, escolhem "Entrar", digitam o nome e o código.
          </p>
          <div className="mt-4 border-t border-border pt-4">
            <p className="text-sm font-semibold">Segurança do acesso</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Se o código antigo foi compartilhado com alguém que não deve mais acessar a granja,
              gere um novo. O código anterior deixará de funcionar e todos os membros precisarão
              receber o novo código.
            </p>
            {!novoCodigo ? (
              <Button className="mt-3" variant="outline" size="sm" onClick={prepararRotacao}>
                <RefreshCw className="mr-1 h-4 w-4" /> Gerar novo código
              </Button>
            ) : (
              <div className="mt-3 space-y-3 rounded-lg border border-warning/50 bg-warning/5 p-3">
                <p className="text-sm font-medium">Novo código gerado (ainda não está ativo)</p>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="min-w-0 flex-1 break-all font-mono text-sm font-bold">
                    {novoCodigo}
                  </p>
                  <Button size="sm" variant="outline" onClick={copiarNovoCodigo}>
                    <Copy className="mr-1 h-4 w-4" /> Copiar
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Para confirmar, digite o nome desta granja. A troca desconectará os outros
                  dispositivos que usam o código antigo.
                </p>
                <Input
                  value={confirmacao}
                  onChange={(e) => setConfirmacao(e.target.value)}
                  placeholder={fazendaNome ?? "Nome da granja"}
                  autoComplete="off"
                />
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    onClick={confirmarRotacao}
                    disabled={rotacionando || !confirmacao.trim()}
                  >
                    {rotacionando ? "Trocando..." : "Confirmar troca"}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={cancelarRotacao}
                    disabled={rotacionando}
                  >
                    Cancelar
                  </Button>
                </div>
              </div>
            )}
          </div>
        </Card>

        <IdentidadeRelatorioCard />

        <Card className="p-5">
          <h2 className="font-display font-semibold text-lg mb-2">Exportar tudo</h2>
          <p className="text-sm text-muted-foreground mb-4">
            Baixa um arquivo .json com todos os dados desta fazenda — útil para guardar uma cópia.
          </p>
          <Button onClick={exportar}>
            <Download className="h-4 w-4 mr-1" /> Baixar backup
          </Button>
        </Card>
      </div>
    </AppShell>
  );
}
