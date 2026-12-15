import {
  BrainCircuit,
  Calculator,
  Check,
  ClipboardCheck,
  Gauge,
  ShieldCheck,
  Truck,
  Users,
  WifiOff,
  Wheat,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { IndicarWhatsApp } from "@/components/IndicarWhatsApp";
import { brl, ORDEM_PLANOS, PLANOS, precoPorDia } from "@/lib/planos";
import { NOME_APP } from "@/lib/legal";
import logoUrl from "@/assets/logo-aviario-pro.webp";

const RECURSOS = [
  {
    icon: WifiOff,
    titulo: "Lançamento do dia em segundos",
    texto: "Mortalidade, peso, água e temperatura. Funciona até sem internet e envia depois.",
  },
  {
    icon: Gauge,
    titulo: "Previsão de peso de verdade",
    texto: "Cada pesagem recalibra a curva da linhagem. Pesagem guiada com uniformidade e CV.",
  },
  {
    icon: Wheat,
    titulo: "Silo ao vivo",
    texto: "Estoque, autonomia em horas e pedido de ração pronto para mandar no WhatsApp.",
  },
  {
    icon: ClipboardCheck,
    titulo: "Piloto automático do lote",
    texto: "Plano de ação do dia com o que fazer primeiro, a partir dos seus próprios registros.",
  },
  {
    icon: Truck,
    titulo: "Melhor dia de abate",
    texto: "Simula o carregamento dia a dia com peso, conversão, jejum, caixas e caminhões.",
  },
  {
    icon: BrainCircuit,
    titulo: "Assistente com IA",
    texto: "Pergunte sobre o lote e receba orientação com os números da sua granja.",
  },
];

const PASSOS = [
  { titulo: "Crie a granja", texto: "Escolha um nome e um código fácil de lembrar." },
  {
    titulo: "Chame a equipe",
    texto: "Família e funcionários entram com o mesmo código, sem pagar a mais.",
  },
  { titulo: "Lance e acompanhe", texto: "Registre o dia e veja o que fazer para fechar melhor." },
];

const PERGUNTAS = [
  {
    p: "Preciso instalar alguma coisa?",
    r: "Não. Abra o site no celular e, se quiser, toque em “Adicionar à tela inicial” para usar como aplicativo.",
  },
  {
    p: "Como eu pago?",
    r: "Pelo Mercado Pago, com Pix, boleto ou cartão. Cada pagamento libera 30 dias e avisamos antes de vencer. Sem fidelidade.",
  },
  {
    p: "E se eu ficar sem internet no galpão?",
    r: "O lançamento do dia fica guardado no celular e é enviado sozinho quando a conexão volta.",
  },
  {
    p: "Meus dados ficam seguros?",
    r: "Cada granja só enxerga os próprios dados, pelo código de acesso. Você pode baixar uma cópia ou excluir a granja quando quiser.",
  },
];

/**
 * Página de apresentação para quem ainda não tem granja no app.
 * `onComecar`: abre a tela de entrar/criar granja (na raiz do site); sem ele, vai para "/?entrar=1".
 */
export function Apresentacao({ onComecar }: { onComecar?: () => void }) {
  const Comecar = ({ texto, className }: { texto: string; className?: string }) =>
    onComecar ? (
      <Button className={className} onClick={onComecar}>
        {texto}
      </Button>
    ) : (
      <Button asChild className={className}>
        <a href="/?entrar=1">{texto}</a>
      </Button>
    );

  return (
    <div className="min-h-[100dvh] bg-background pb-12">
      <header className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 pt-[max(1rem,env(safe-area-inset-top))]">
        <div className="flex items-center gap-2">
          <img src={logoUrl} alt={NOME_APP} width={40} height={40} className="h-10 w-10" />
          <span className="font-display text-lg font-bold">
            AVIÁRIO <span className="text-primary">PRO</span>
          </span>
        </div>
        <Comecar texto="Entrar" className="h-10" />
      </header>

      <main className="mx-auto max-w-5xl space-y-14 px-4 pt-8">
        <section className="hero-central relative overflow-hidden rounded-2xl border border-border px-5 py-10 text-center md:px-10 md:py-14">
          <p className="eyebrow">Gestão de frango de corte</p>
          <h1 className="mx-auto mt-2 max-w-3xl text-3xl leading-tight md:text-5xl">
            Mais peso, melhor conversão e menos perda, com o lote na palma da mão
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base text-muted-foreground md:text-lg">
            O {NOME_APP} junta o lançamento do dia, a previsão de peso, o silo e o planejamento de
            abate num só lugar, feito para quem está dentro do galpão.
          </p>
          <div className="mx-auto mt-7 flex max-w-md flex-col gap-2 sm:flex-row sm:justify-center">
            <Comecar texto="Começar agora" className="h-12 px-6 text-base" />
            <Button asChild variant="outline" className="h-12 px-6 text-base">
              <a href="#planos">Ver planos</a>
            </Button>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            A partir de {brl(PLANOS.essencial.precoMensal)} por mês · Pix, boleto ou cartão
          </p>
        </section>

        <section aria-labelledby="recursos" className="space-y-5">
          <h2 id="recursos" className="text-center text-2xl md:text-3xl">
            O que o app faz pela sua granja
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {RECURSOS.map((r) => (
              <Card key={r.titulo} className="flex gap-3 p-4">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                  <r.icon className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="font-semibold">{r.titulo}</h3>
                  <p className="mt-0.5 text-sm text-muted-foreground">{r.texto}</p>
                </div>
              </Card>
            ))}
          </div>
        </section>

        <section aria-labelledby="como" className="space-y-5">
          <h2 id="como" className="text-center text-2xl md:text-3xl">
            Como funciona
          </h2>
          <ol className="grid gap-3 md:grid-cols-3">
            {PASSOS.map((s, i) => (
              <li key={s.titulo}>
                <Card className="h-full p-4">
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                    {i + 1}
                  </span>
                  <h3 className="mt-3 font-semibold">{s.titulo}</h3>
                  <p className="mt-0.5 text-sm text-muted-foreground">{s.texto}</p>
                </Card>
              </li>
            ))}
          </ol>
        </section>

        <section id="planos" aria-labelledby="titulo-planos" className="scroll-mt-6 space-y-5">
          <div className="text-center">
            <h2 id="titulo-planos" className="text-2xl md:text-3xl">
              Planos
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Uma assinatura vale para toda a equipe da granja. Sem fidelidade.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {ORDEM_PLANOS.map((id) => {
              const p = PLANOS[id];
              return (
                <Card
                  key={id}
                  className={`relative flex flex-col p-5 ${p.destaque ? "border-2 border-primary" : ""}`}
                >
                  {p.destaque && (
                    <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-primary px-3 py-0.5 text-xs font-semibold text-primary-foreground">
                      {p.destaque}
                    </span>
                  )}
                  <h3 className="text-xl font-bold">{p.nome}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{p.chamada}</p>
                  <p className="mt-4 text-3xl font-extrabold">
                    {brl(p.precoMensal)}
                    <span className="text-sm font-medium text-muted-foreground">/mês</span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    cerca de {brl(Math.round(precoPorDia(p) * 100) / 100)} por dia
                  </p>
                  <ul className="mt-4 flex-1 space-y-1.5">
                    {p.beneficios.map((b) => (
                      <li key={b} className="flex items-start gap-2 text-sm">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> {b}
                      </li>
                    ))}
                  </ul>
                  <Comecar texto={`Começar com o ${p.nome}`} className="mt-5 h-11 w-full" />
                </Card>
              );
            })}
          </div>
          <div className="grid gap-2 text-sm text-muted-foreground md:grid-cols-3">
            <p className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> Pagamento seguro pelo
              Mercado Pago.
            </p>
            <p className="flex items-start gap-2">
              <Calculator className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> Cada pagamento libera
              30 dias.
            </p>
            <p className="flex items-start gap-2">
              <Users className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> Família e funcionários no
              mesmo código.
            </p>
          </div>
        </section>

        <section aria-labelledby="duvidas" className="mx-auto max-w-3xl space-y-3">
          <h2 id="duvidas" className="text-center text-2xl md:text-3xl">
            Dúvidas
          </h2>
          {PERGUNTAS.map((q) => (
            <details key={q.p} className="rounded-xl border border-border bg-card p-4">
              <summary className="cursor-pointer font-semibold">{q.p}</summary>
              <p className="mt-2 text-sm text-muted-foreground">{q.r}</p>
            </details>
          ))}
        </section>

        <section className="hero-central relative overflow-hidden rounded-2xl border border-border px-5 py-8 text-center">
          <h2 className="text-2xl md:text-3xl">Pronto para o próximo lote?</h2>
          <div className="mx-auto mt-5 flex max-w-md flex-col gap-2 sm:flex-row sm:justify-center">
            <Comecar texto="Começar agora" className="h-12 px-6 text-base" />
            <IndicarWhatsApp className="h-12 px-6 text-base" />
          </div>
        </section>
      </main>

      <footer className="mx-auto mt-10 flex max-w-5xl flex-wrap justify-center gap-x-5 gap-y-2 px-4 text-sm text-muted-foreground">
        <span>
          © {new Date().getFullYear()} {NOME_APP}
        </span>
        <a href="/privacidade" className="underline">
          Política de privacidade
        </a>
        <a href="/excluir-conta" className="underline">
          Excluir conta e dados
        </a>
      </footer>
    </div>
  );
}
