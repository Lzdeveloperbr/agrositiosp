import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  Check,
  Crown,
  ExternalLink,
  Loader2,
  LogOut,
  RotateCcw,
  ShieldCheck,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { useFazenda } from "@/lib/cloud/fazenda";
import { useAssinatura } from "@/lib/cloud/assinatura";
import { cancelarCartao, conferirPagamento, iniciarPagamento } from "@/lib/mercado-pago.functions";
import {
  brl,
  diasParaVencer,
  ORDEM_PLANOS,
  PLANOS,
  precoPorDia,
  produtoPlay,
  temAcesso,
  type PlanoId,
  type StatusAssinatura,
} from "@/lib/planos";
import { linkGerenciarAssinatura } from "@/lib/play-billing";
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
  const [comprando, setComprando] = useState<"cancelar" | null>(null);
  const pagar = useServerFn(iniciarPagamento);
  const conferir = useServerFn(conferirPagamento);
  const cancelar = useServerFn(cancelarCartao);
  const [abrindo, setAbrindo] = useState<PlanoId | null>(null);
  const [conferindo, setConferindo] = useState(false);
  const [formaPagamento, setFormaPagamento] = useState<"pix" | "cartao">("pix");
  const [emailCartao, setEmailCartao] = useState("");

  // Volta do Mercado Pago: confere o pagamento na hora e espera a liberação.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get("mp") !== "retorno" || !codigo) return;
    window.history.replaceState(null, "", window.location.pathname);
    const pagamentoId = q.get("payment_id") || q.get("collection_id") || undefined;
    const assinaturaId = q.get("preapproval_id") || undefined;
    const status = q.get("status") || q.get("collection_status");
    if (status === "rejected" || status === "null") {
      toast.error("O pagamento não foi concluído. Tente de novo ou escolha outra forma.");
      return;
    }
    let ativo = true;
    setConferindo(true);
    void (async () => {
      try {
        if (pagamentoId || assinaturaId)
          await conferir({ data: { codigo, pagamentoId, assinaturaId } });
      } catch {
        /* o aviso automático do Mercado Pago libera em seguida */
      }
      for (let i = 0; i < 20 && ativo; i++) {
        await recarregar();
        if (lerPlanoAtual()) break;
        await new Promise((r) => setTimeout(r, 4000));
      }
      if (!ativo) return;
      setConferindo(false);
      if (lerPlanoAtual()) toast.success("Pagamento confirmado. Acesso liberado. Bom lote!");
      else if (status === "pending" || status === "in_process")
        toast.info("Pagamento em análise. O acesso libera sozinho assim que for aprovado.");
      else toast.info("Ainda não recebemos a confirmação. Ela chega em alguns minutos.");
    })();
    return () => {
      ativo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [codigo]);

  // Plano atual lido no momento (o efeito acima roda fora do ciclo de render).
  const planoRef = useRef(plano);
  planoRef.current = plano;
  const lerPlanoAtual = () => planoRef.current;

  const dias = diasParaVencer(assinatura);

  /** Abre o checkout do Mercado Pago; lá a pessoa escolhe Pix, boleto ou cartão. */
  async function abrirPagamento(id: PlanoId) {
    if (!codigo || abrindo) return;
    if (formaPagamento === "cartao" && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailCartao.trim())) {
      toast.error("Informe um e-mail válido para criar a assinatura recorrente no cartão.");
      return;
    }
    setAbrindo(id);
    try {
      const { url } = await pagar({
        data: {
          codigo,
          plano: id,
          meio: formaPagamento,
          ...(formaPagamento === "cartao" ? { email: emailCartao.trim().toLowerCase() } : {}),
        },
      });
      window.location.href = url;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível abrir o pagamento.");
      setAbrindo(null);
    }
  }

  async function cancelarRenovacao() {
    if (!codigo) return;
    if (
      !window.confirm(
        "Cancelar a renovação automática no cartão? O acesso continua até o fim do mês já pago.",
      )
    )
      return;
    setComprando("cancelar");
    try {
      await cancelar({ data: { codigo } });
      await recarregar();
      toast.success("Renovação cancelada. Nada mais será cobrado no cartão.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível cancelar.");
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
            <ShieldCheck className="h-3.5 w-3.5 text-primary" /> Pix, boleto ou cartão pelo Mercado
            Pago
          </p>
          <h1 className="mt-1 text-3xl md:text-4xl">Escolha o plano da sua granja</h1>
          <p className="mx-auto mt-2 max-w-2xl text-sm text-muted-foreground">
            Mais peso, melhor conversão e menos perda de lançamento. Sem fidelidade: cancele quando
            quiser.
          </p>
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            <Users className="h-3.5 w-3.5" /> Uma assinatura vale para toda a equipe da granja
            {fazendaNome ? ` · ${fazendaNome}` : ""}
          </p>
        </header>

        {conferindo && (
          <Card className="flex items-center gap-3 border-primary/40 bg-primary/5 p-4 text-sm">
            <Loader2 className="h-5 w-5 shrink-0 animate-spin text-primary" />
            Conferindo seu pagamento com o Mercado Pago. O acesso libera sozinho, pode levar alguns
            instantes.
          </Card>
        )}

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
                  {assinatura.autoRenova
                    ? "Próxima cobrança até"
                    : assinatura.status === "teste"
                      ? "Teste grátis até"
                      : "Acesso até"}{" "}
                  {new Date(assinatura.expiraEm).toLocaleDateString("pt-BR")}
                  {assinatura.origem === "cortesia" ? " · cortesia" : ""}
                </p>
              )}
            </div>
            {assinatura.origem === "mercado_pago" && assinatura.autoRenova && (
              <div className="flex flex-wrap gap-2">
                <Button asChild variant="outline" size="sm">
                  <a
                    href="https://www.mercadopago.com.br/subscriptions"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Ver no Mercado Pago <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={cancelarRenovacao}
                  disabled={!!comprando}
                >
                  {comprando === "cancelar" && <Loader2 className="h-4 w-4 animate-spin" />}
                  Cancelar renovação
                </Button>
              </div>
            )}
            {assinatura.origem === "mercado_pago" &&
              !assinatura.autoRenova &&
              dias !== null &&
              dias <= 5 && (
                <Button
                  size="sm"
                  onClick={() => abrirPagamento(assinatura.plano)}
                  disabled={!!abrindo}
                >
                  {dias > 0 ? `Vence em ${dias} dia${dias > 1 ? "s" : ""}: pagar` : "Pagar agora"}
                </Button>
              )}
            {assinatura.origem === "google_play" && (
              <Button asChild variant="outline" size="sm">
                <a
                  href={linkGerenciarAssinatura(produtoPlay(assinatura.plano))}
                  target="_blank"
                  rel="noreferrer"
                >
                  Gerenciar no Google Play <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </Button>
            )}
          </Card>
        )}

        <Card className="space-y-4 border-border/80 p-4 md:p-5">
          <div>
            <h2 className="text-lg font-bold">Como você prefere pagar?</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Escolha a modalidade antes de selecionar o plano. O preço mensal é o mesmo.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Button
              type="button"
              variant={formaPagamento === "pix" ? "default" : "outline"}
              className="h-auto justify-start whitespace-normal px-4 py-3 text-left"
              onClick={() => setFormaPagamento("pix")}
            >
              <span className="block">
                <span className="block font-semibold">Pix ou boleto</span>
                <span className="mt-1 block text-xs font-normal opacity-80">
                  Pagamento avulso · 30 dias de acesso por pagamento · sem renovação automática
                </span>
              </span>
            </Button>
            <Button
              type="button"
              variant={formaPagamento === "cartao" ? "default" : "outline"}
              className="h-auto justify-start whitespace-normal px-4 py-3 text-left"
              onClick={() => setFormaPagamento("cartao")}
            >
              <span className="block">
                <span className="block font-semibold">Cartão de crédito</span>
                <span className="mt-1 block text-xs font-normal opacity-80">
                  Assinatura mensal recorrente · cobrança automática · cancelável
                </span>
              </span>
            </Button>
          </div>
          {formaPagamento === "cartao" && (
            <div className="max-w-md space-y-2">
              <label htmlFor="email-assinatura-cartao" className="text-sm font-medium">
                E-mail do titular do cartão
              </label>
              <Input
                id="email-assinatura-cartao"
                type="email"
                autoComplete="email"
                inputMode="email"
                placeholder="seuemail@exemplo.com"
                value={emailCartao}
                onChange={(event) => setEmailCartao(event.target.value)}
                aria-describedby="ajuda-email-cartao"
              />
              <p id="ajuda-email-cartao" className="text-xs text-muted-foreground">
                O Mercado Pago usa esse e-mail para identificar o titular da assinatura.
              </p>
            </div>
          )}
        </Card>

        <div className="grid gap-4 md:grid-cols-3">
          {ORDEM_PLANOS.map((id) => {
            const p = PLANOS[id];
            const atual = plano === id;
            const destaque = !!p.destaque;
            const preco = brl(p.precoMensal);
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
                  <span className="text-base font-medium text-muted-foreground">/mês</span>
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  cerca de {brl(Math.round(precoPorDia(p) * 100) / 100)} por dia · pago por mês
                </p>
                <ul className="mt-5 flex-1 space-y-2">
                  {p.beneficios.map((b) => (
                    <li key={b} className="flex items-start gap-2 text-sm">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> {b}
                    </li>
                  ))}
                </ul>
                <Button
                  className="mt-6 h-12 w-full text-base"
                  variant={destaque || atual ? "default" : "outline"}
                  disabled={
                    !!comprando ||
                    !!abrindo ||
                    (atual && !!assinatura?.autoRenova && formaPagamento === "cartao")
                  }
                  onClick={() => abrirPagamento(id)}
                >
                  {abrindo === id && <Loader2 className="h-4 w-4 animate-spin" />}
                  {atual
                    ? assinatura?.autoRenova && formaPagamento === "cartao"
                      ? "Seu plano atual"
                      : "Continuar com este plano"
                    : plano
                      ? `Mudar para ${p.nome}`
                      : `Assinar ${p.nome}`}
                  {formaPagamento === "cartao" ? " · cartão" : " · Pix/boleto"}
                </Button>
              </Card>
            );
          })}
        </div>

        <div className="grid gap-3 text-sm md:grid-cols-3">
          <p className="flex items-start gap-2 text-muted-foreground">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> Pagamento seguro pelo
            Mercado Pago: Pix, boleto ou cartão. Liberação automática.
          </p>
          <p className="flex items-start gap-2 text-muted-foreground">
            <RotateCcw className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> Pix/boleto liberam 30
            dias por pagamento. Cartão renova mensalmente e pode ser cancelado.
          </p>
          <p className="flex items-start gap-2 text-muted-foreground">
            <Users className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> Família e funcionários usam o
            mesmo código da granja, sem pagar a mais.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          {obrigatoria && (
            <Button variant="ghost" size="sm" onClick={sair}>
              <LogOut className="h-4 w-4" /> Sair da granja {codigo ? `(${codigo})` : ""}
            </Button>
          )}
          <p className="text-center text-xs text-muted-foreground">
            <a href="/privacidade" className="underline">
              Política de privacidade
            </a>{" "}
            ·{" "}
            <a href="/excluir-conta" className="underline">
              Excluir conta e dados
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
