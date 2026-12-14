import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  Check,
  Crown,
  Download,
  ExternalLink,
  Loader2,
  LogOut,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useFazenda } from "@/lib/cloud/fazenda";
import { useAssinatura } from "@/lib/cloud/assinatura";
import { confirmarCompraPlay } from "@/lib/assinatura.functions";
import {
  brl,
  DIAS_TESTE_GRATIS,
  economiaAnual,
  ORDEM_PLANOS,
  PLANOS,
  precoPorDia,
  produtoPlay,
  temAcesso,
  type Periodo,
  type PlanoId,
  type StatusAssinatura,
} from "@/lib/planos";
import {
  comprarNoPlay,
  comprasAtivas,
  LINK_PLAY_STORE,
  linkGerenciarAssinatura,
  precosDaLoja,
  servicoPlay,
} from "@/lib/play-billing";
import logoUrl from "@/assets/logo-aviario-pro.webp";

const STATUS: Record<StatusAssinatura, string> = {
  ativa: "Ativa",
  teste: "Teste grátis",
  carencia: "Pagamento pendente (acesso mantido)",
  suspensa: "Suspensa por falta de pagamento",
  pausada: "Pausada",
  cancelada: "Cancelada (acesso até o fim do período)",
  expirada: "Expirada",
  pendente: "Aguardando pagamento",
};

/** Vitrine de planos. `obrigatoria`: granja sem assinatura (tela cheia, sem o menu do app). */
export function VitrinePlanos({ obrigatoria = false }: { obrigatoria?: boolean }) {
  const { codigo, fazendaNome, sair } = useFazenda();
  const { assinatura, plano, recarregar } = useAssinatura();
  const confirmar = useServerFn(confirmarCompraPlay);
  const [periodo, setPeriodo] = useState<Periodo>("anual");
  const [noApp, setNoApp] = useState<boolean | null>(null);
  const [precosLoja, setPrecosLoja] = useState<Record<string, string>>({});
  const [comprando, setComprando] = useState<PlanoId | "restaurar" | null>(null);

  useEffect(() => {
    void servicoPlay().then((s) => setNoApp(!!s));
    void precosDaLoja().then(setPrecosLoja);
  }, []);

  const jaAssinou = !!assinatura;

  async function assinar(id: PlanoId) {
    if (!codigo) return;
    const produtoId = produtoPlay(id, periodo);
    setComprando(id);
    try {
      const token = await comprarNoPlay(produtoId);
      await confirmar({ data: { codigo, produtoId, purchaseToken: token } });
      await recarregar();
      toast.success(`Plano ${PLANOS[id].nome} ativado. Bom lote!`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      if (!/abort|cancel/i.test(msg)) toast.error(msg || "Não foi possível concluir a assinatura.");
    } finally {
      setComprando(null);
    }
  }

  async function restaurar() {
    if (!codigo) return;
    setComprando("restaurar");
    try {
      const compras = await comprasAtivas();
      if (!compras.length) return toast.info("Nenhuma assinatura ativa nesta conta Google.");
      for (const c of compras)
        await confirmar({ data: { codigo, produtoId: c.itemId, purchaseToken: c.purchaseToken } });
      await recarregar();
      toast.success("Assinatura restaurada.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível restaurar.");
    } finally {
      setComprando(null);
    }
  }

  return (
    <div
      className={
        obrigatoria
          ? "min-h-[100dvh] bg-background px-4 pb-10 pt-[max(1.5rem,env(safe-area-inset-top))]"
          : ""
      }
    >
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="hero-central relative overflow-hidden rounded-2xl border border-border px-5 py-7 text-center md:px-8">
          {obrigatoria && (
            <img
              src={logoUrl}
              alt="Aviário Pro"
              width={72}
              height={72}
              className="mx-auto mb-3 h-[72px] w-[72px]"
            />
          )}
          <p className="eyebrow inline-flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-primary" /> {DIAS_TESTE_GRATIS} dias grátis para
            novos assinantes
          </p>
          <h1 className="mt-1 text-3xl md:text-4xl">Escolha o plano da sua granja</h1>
          <p className="mx-auto mt-2 max-w-2xl text-sm text-muted-foreground">
            Mais peso, melhor conversão e menos perda de lançamento. Cancele quando quiser pelo
            Google Play.
          </p>
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            <Users className="h-3.5 w-3.5" /> Uma assinatura vale para toda a equipe da granja
            {fazendaNome ? ` · ${fazendaNome}` : ""}
          </p>
        </header>

        {assinatura && (
          <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <p className="text-xs font-semibold uppercase text-muted-foreground">
                Sua assinatura
              </p>
              <p className="text-lg font-bold">
                {PLANOS[assinatura.plano].nome} ·{" "}
                <span className={temAcesso(assinatura) ? "text-success" : "text-destructive"}>
                  {STATUS[assinatura.status]}
                </span>
              </p>
              {assinatura.expiraEm && (
                <p className="text-xs text-muted-foreground">
                  {assinatura.autoRenova ? "Renova em" : "Acesso até"}{" "}
                  {new Date(assinatura.expiraEm).toLocaleDateString("pt-BR")}
                  {assinatura.origem === "cortesia" ? " · cortesia" : ""}
                </p>
              )}
            </div>
            {assinatura.origem === "google_play" && (
              <Button asChild variant="outline" size="sm">
                <a
                  href={linkGerenciarAssinatura(produtoPlay(assinatura.plano, "mensal"))}
                  target="_blank"
                  rel="noreferrer"
                >
                  Gerenciar no Google Play <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </Button>
            )}
          </Card>
        )}

        <div className="flex justify-center">
          <div
            role="tablist"
            aria-label="Período"
            className="inline-flex rounded-full border border-border bg-card p-1"
          >
            {(["mensal", "anual"] as const).map((p) => (
              <button
                key={p}
                role="tab"
                aria-selected={periodo === p}
                onClick={() => setPeriodo(p)}
                className={`rounded-full px-5 py-2 text-sm font-semibold transition-colors ${periodo === p ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
              >
                {p === "mensal" ? "Mensal" : "Anual · 2 meses grátis"}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {ORDEM_PLANOS.map((id) => {
            const p = PLANOS[id];
            const atual = plano === id;
            const destaque = !!p.destaque;
            const precoLoja = precosLoja[produtoPlay(id, periodo)];
            const preco = precoLoja ?? brl(periodo === "mensal" ? p.precoMensal : p.precoAnual);
            return (
              <Card
                key={id}
                className={`relative flex flex-col p-5 ${destaque ? "border-2 border-primary shadow-lg md:-translate-y-2" : ""}`}
              >
                {destaque && (
                  <span className="absolute -top-3 left-1/2 inline-flex -translate-x-1/2 items-center gap-1 rounded-full bg-primary px-3 py-1 text-xs font-bold text-primary-foreground">
                    <Crown className="h-3.5 w-3.5" /> {p.destaque}
                  </span>
                )}
                <h2 className="text-2xl">{p.nome}</h2>
                <p className="mt-1 min-h-10 text-sm text-muted-foreground">{p.chamada}</p>
                <p className="mt-4 text-4xl font-extrabold tabular-nums">
                  {preco}
                  <span className="text-base font-medium text-muted-foreground">
                    /{periodo === "mensal" ? "mês" : "ano"}
                  </span>
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {periodo === "anual"
                    ? `equivale a ${brl(p.precoAnual / 12)}/mês · economize ${brl(economiaAnual(p))}`
                    : `ou ${brl(p.precoAnual)}/ano (menos de ${brl(Math.ceil(precoPorDia(p) * 100) / 100)} por dia)`}
                </p>
                <ul className="mt-5 flex-1 space-y-2">
                  {p.beneficios.map((b) => (
                    <li key={b} className="flex items-start gap-2 text-sm">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> {b}
                    </li>
                  ))}
                </ul>
                {noApp === false ? (
                  <Button
                    asChild
                    className="mt-6 h-12 w-full"
                    variant={destaque ? "default" : "outline"}
                  >
                    <a href={LINK_PLAY_STORE} target="_blank" rel="noreferrer">
                      <Download className="h-4 w-4" /> Assinar pelo app da Google Play
                    </a>
                  </Button>
                ) : (
                  <Button
                    className="mt-6 h-12 w-full text-base"
                    variant={destaque ? "default" : "outline"}
                    disabled={atual || !!comprando || noApp === null}
                    onClick={() => assinar(id)}
                  >
                    {comprando === id ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                    {atual
                      ? "Seu plano atual"
                      : jaAssinou
                        ? `Mudar para ${p.nome}`
                        : `Começar ${DIAS_TESTE_GRATIS} dias grátis`}
                  </Button>
                )}
              </Card>
            );
          })}
        </div>

        <div className="grid gap-3 text-sm md:grid-cols-3">
          <p className="flex items-start gap-2 text-muted-foreground">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> Pagamento seguro pelo
            Google Play, com as formas de pagamento aceitas pela loja.
          </p>
          <p className="flex items-start gap-2 text-muted-foreground">
            <RotateCcw className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> Cancele quando quiser; o
            acesso continua até o fim do período pago.
          </p>
          <p className="flex items-start gap-2 text-muted-foreground">
            <Users className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> Família e funcionários usam o
            mesmo código da granja, sem pagar a mais.
          </p>
        </div>

        {noApp === false && (
          <p className="text-center text-xs text-muted-foreground">
            A assinatura é feita pelo aplicativo Aviário Pro da Google Play. Depois de assinar lá,
            ela vale também aqui no navegador com o mesmo código da granja.
          </p>
        )}

        <div className="flex flex-wrap items-center justify-center gap-2">
          {noApp && (
            <Button variant="ghost" size="sm" onClick={restaurar} disabled={!!comprando}>
              {comprando === "restaurar" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RotateCcw className="h-4 w-4" />
              )}{" "}
              Restaurar assinatura
            </Button>
          )}
          {obrigatoria && (
            <Button variant="ghost" size="sm" onClick={sair}>
              <LogOut className="h-4 w-4" /> Sair da granja {codigo ? `(${codigo})` : ""}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
