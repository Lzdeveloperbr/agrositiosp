import {
  ArrowRight,
  BarChart3,
  BrainCircuit,
  Check,
  ChevronRight,
  ClipboardCheck,
  CloudOff,
  Gauge,
  LockKeyhole,
  MessageCircle,
  ShieldCheck,
  Smartphone,
  Truck,
  Wheat,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { IndicarWhatsApp } from "@/components/IndicarWhatsApp";
import { brl, ORDEM_PLANOS, PLANOS, precoPorDia } from "@/lib/planos";\n\nconst WHATSAPP_VENDAS = "5517997042834";\nconst linkContratar = (plano: string, valor: string) =>\n  `https://wa.me/${WHATSAPP_VENDAS}?text=${encodeURIComponent(\n    `Olá! Quero adquirir o plano ${plano} do Aviário Pro (${valor}/30 dias). Pode me enviar os dados para pagamento via Pix?`\n  )}`;
import { NOME_APP } from "@/lib/legal";
import logoUrl from "@/assets/logo-aviario-pro.webp";

const DESTAQUES = [
  {
    icon: CloudOff,
    titulo: "Feito para o galpão — até sem sinal",
    texto:
      "Registre o manejo mesmo quando a internet falhar. Os lançamentos ficam na fila do aparelho e sincronizam quando a conexão voltar.",
  },
  {
    icon: Gauge,
    titulo: "Acompanhe o desempenho do lote",
    texto:
      "Registre pesagens e acompanhe projeções recalibradas com os dados informados, sem confundir estimativa com medição real.",
  },
  {
    icon: Wheat,
    titulo: "Saiba como está o silo",
    texto:
      "Acompanhe estoque, autonomia estimada, entregas e necessidade de reposição em um só lugar.",
  },
  {
    icon: ClipboardCheck,
    titulo: "Tenha prioridades claras todos os dias",
    texto: "O piloto automático organiza alertas e ações a partir dos registros da própria granja.",
  },
  {
    icon: Truck,
    titulo: "Planeje o carregamento",
    texto:
      "Simule cenários de abate, densidade, jejum, caixas e caminhões para apoiar o planejamento.",
  },
  {
    icon: BrainCircuit,
    titulo: "Converse com os dados da granja",
    texto:
      "No Premium, o assistente de IA ajuda a consultar informações operacionais e entender indicadores registrados.",
  },
];

const FLUXO = [
  {
    numero: "01",
    titulo: "Crie o espaço da sua granja",
    texto: "Defina o nome e o código de acesso da propriedade.",
  },
  {
    numero: "02",
    titulo: "Compartilhe com a equipe",
    texto:
      "A equipe autorizada usa o mesmo código da granja, sem cobrança individual por funcionário.",
  },
  {
    numero: "03",
    titulo: "Registre a rotina",
    texto: "Faça lançamentos rápidos, acompanhe indicadores e consulte o histórico.",
  },
  {
    numero: "04",
    titulo: "Decida com mais contexto",
    texto:
      "Use relatórios, alertas e projeções como apoio — sempre distinguindo dados medidos de estimativas.",
  },
];

const CONFIANCA = [
  {
    icon: LockKeyhole,
    titulo: "Dados separados por granja",
    texto: "O acesso aos registros é limitado pelo código e pelas políticas de segurança do banco.",
  },
  {
    icon: Smartphone,
    titulo: "Acesso pelo celular",
    texto: "Use pelo navegador e adicione à tela inicial para ter uma experiência de aplicativo.",
  },
  {
    icon: ShieldCheck,
    titulo: "Você no controle",
    texto: "Consulte as opções de backup, exportação e exclusão de dados disponíveis no sistema.",
  },
];

const PERGUNTAS = [
  {
    p: "Preciso instalar um aplicativo?",
    r: "Não. O sistema pode ser aberto pelo navegador do celular. Se quiser, adicione o site à tela inicial para acessá-lo como um aplicativo.",
  },
  {
    p: "Funciona sem internet?",
    r: "O lançamento rápido mantém os dados digitados em uma fila local e tenta sincronizar quando a conexão retorna. Recursos que dependem do servidor precisam de internet.",
  },
  {
    p: "A assinatura é por funcionário?",
    r: "Não. A assinatura é vinculada à granja; a equipe autorizada utiliza o mesmo código de acesso, conforme as permissões disponíveis.",
  },
  {
    p: "Quais formas de pagamento são aceitas?",
    r: "No momento, a contratação é feita por Pix com atendimento pelo WhatsApp. Você recebe a chave em conversa privada, envia o comprovante e o acesso é liberado manualmente após a confirmação do crédito. Cada pagamento cobre 30 dias, sem renovação automática.",
  },
  {
    p: "Posso cancelar?",
    r: "Não há cobrança recorrente neste formato. Cada pagamento Pix cobre 30 dias; para continuar usando, basta solicitar a renovação pelo WhatsApp antes ou depois do vencimento.",
  },
  {
    p: "A IA substitui o técnico ou veterinário?",
    r: "Não. A IA é um apoio para consultar registros e indicadores. Decisões sanitárias, nutricionais e de manejo devem ser validadas com o profissional responsável.",
  },
  {
    p: "Meus dados ficam visíveis para outras granjas?",
    r: "Não devem ficar. O sistema usa isolamento por granja e políticas de acesso no banco. Nunca compartilhe seu código com pessoas não autorizadas.",
  },
];

export function Apresentacao({ onComecar }: { onComecar?: () => void }) {
  const Comecar = ({ texto, className }: { texto: string; className?: string }) =>
    onComecar ? (
      <Button className={className} onClick={onComecar}>
        {texto} <ArrowRight className="ml-2 h-4 w-4" />
      </Button>
    ) : (
      <Button asChild className={className}>
        <a href="/?entrar=1">
          {texto} <ArrowRight className="ml-2 h-4 w-4" />
        </a>
      </Button>
    );

  return (
    <div className="min-h-[100dvh] overflow-hidden bg-background pb-12">
      <header className="sticky top-0 z-30 border-b border-border/70 bg-background/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <a href="#inicio" className="flex items-center gap-2" aria-label={NOME_APP}>
            <img src={logoUrl} alt="" width={42} height={42} className="h-10 w-10" />
            <span className="font-display text-lg font-extrabold tracking-tight">
              AVIÁRIO <span className="text-primary">PRO</span>
            </span>
          </a>
          <nav className="hidden items-center gap-6 text-sm font-medium text-muted-foreground md:flex">
            <a className="transition-colors hover:text-foreground" href="#recursos">
              Recursos
            </a>
            <a className="transition-colors hover:text-foreground" href="#como-funciona">
              Como funciona
            </a>
            <a className="transition-colors hover:text-foreground" href="#planos">
              Planos
            </a>
            <a className="transition-colors hover:text-foreground" href="#duvidas">
              Dúvidas
            </a>
          </nav>
          <Comecar texto="Entrar" className="h-10 px-4" />
        </div>
        <nav aria-label="Navegação da apresentação" className="mx-auto flex max-w-6xl gap-5 overflow-x-auto px-4 pb-3 text-xs font-semibold text-muted-foreground md:hidden">
          <a className="shrink-0" href="#recursos">Recursos</a>
          <a className="shrink-0" href="#como-funciona">Como funciona</a>
          <a className="shrink-0" href="#planos">Planos e preços</a>
          <a className="shrink-0" href="#duvidas">Dúvidas</a>
        </nav>
      </header>

      <main id="inicio" className="mx-auto max-w-6xl space-y-20 px-4 pt-8 md:pt-12">
        <section className="landing-hero hero-central relative overflow-hidden rounded-[2rem] border border-primary/25 bg-gradient-to-br from-primary/10 via-card to-background px-5 py-12 text-center shadow-2xl shadow-primary/10 md:px-12 md:py-20">
          <div className="pointer-events-none absolute -right-24 -top-28 h-72 w-72 rounded-full bg-primary/10 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-32 -left-24 h-72 w-72 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative mx-auto max-w-4xl">
            <div className="relative mx-auto mb-5 grid h-24 w-24 place-items-center rounded-[2rem] border border-primary/20 bg-card/80 shadow-xl shadow-primary/15 backdrop-blur avi-logo-float">
              <span className="avi-logo-glow absolute inset-0 rounded-[2rem] bg-primary/10 blur-xl" />
              <img src={logoUrl} alt="Logo Aviário Pro" width={76} height={76} className="relative h-[76px] w-[76px] object-contain drop-shadow-lg" />
            </div>
            <span className="eyebrow inline-flex items-center gap-2 rounded-full border border-primary/20 bg-background/70 px-4 py-2 shadow-sm">
              <Zap className="h-3.5 w-3.5 text-primary" />
              Gestão inteligente para frango de corte
            </span>
            <h1 className="mx-auto mt-5 max-w-4xl text-4xl font-extrabold leading-[1.08] tracking-tight md:text-6xl">
              Sua granja mais organizada. Suas decisões com mais informação.
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground md:text-xl">
              Manejo diário, pesagens, ração, silo, indicadores e planejamento em uma plataforma
              criada para a rotina real do produtor de frango de corte.
            </p>
            <div className="mx-auto mt-8 flex max-w-xl flex-col justify-center gap-3 sm:flex-row">
              <Comecar texto="Acessar o sistema" className="h-12 px-7 text-base" />
              <Button asChild variant="outline" className="h-12 px-7 text-base">
                <a href="#planos">
                  Comparar planos <ChevronRight className="ml-1 h-4 w-4" />
                </a>
              </Button>
            </div>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-medium text-muted-foreground md:text-sm">
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-4 w-4 text-primary" /> Uma assinatura por granja
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-4 w-4 text-primary" /> Acesso pelo celular
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-4 w-4 text-primary" /> Pagamento mensal sem renovação automática
              </span>
            </div>
            <div className="landing-preview mx-auto mt-10 max-w-4xl rounded-2xl border border-white/50 bg-card/95 p-3 text-left shadow-2xl shadow-primary/10 backdrop-blur sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-primary" />
                  <span className="text-sm font-bold">Central da granja</span>
                  <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                    PRÉVIA ILUSTRATIVA
                  </span>
                </div>
                <span className="text-xs text-muted-foreground">Visão geral da operação</span>
              </div>
              <div className="grid gap-3 py-4 sm:grid-cols-3">
                <div className="rounded-xl border border-border bg-background p-4">
                  <span className="text-xs text-muted-foreground">Acompanhamento</span>
                  <div className="mt-2 flex items-center gap-2">
                    <Gauge className="h-5 w-5 text-primary" />
                    <strong className="text-lg">Peso do lote</strong>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Pesagens e evolução registradas
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-background p-4">
                  <span className="text-xs text-muted-foreground">Alimentação</span>
                  <div className="mt-2 flex items-center gap-2">
                    <Wheat className="h-5 w-5 text-primary" />
                    <strong className="text-lg">Controle do silo</strong>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">Estoque e autonomia estimada</p>
                </div>
                <div className="rounded-xl border border-border bg-background p-4">
                  <span className="text-xs text-muted-foreground">Organização</span>
                  <div className="mt-2 flex items-center gap-2">
                    <ClipboardCheck className="h-5 w-5 text-primary" />
                    <strong className="text-lg">Rotina diária</strong>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Tarefas, alertas e lançamentos
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-primary/5 px-4 py-3 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-primary" /> Dados organizados por granja
                </span>
                <span>Celular e computador</span>
              </div>
            </div>
          </div>
        </section>

        <section id="recursos" aria-labelledby="recursos-titulo" className="scroll-mt-24 space-y-7">
          <div className="mx-auto max-w-2xl text-center">
            <p className="eyebrow">Da rotina à gestão</p>
            <h2 id="recursos-titulo" className="mt-2 text-3xl font-bold tracking-tight md:text-4xl">
              Tudo conectado ao desempenho do lote
            </h2>
            <p className="mt-3 text-muted-foreground">
              Menos informação espalhada em cadernos e planilhas. Mais clareza para acompanhar o que
              acontece na granja.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {DESTAQUES.map((item, i) => (
              <Card
                key={item.titulo}
                style={{ animationDelay: `${i * 70}ms` }}
              className="group h-full rounded-2xl border-border/80 bg-card/90 p-5 shadow-sm transition-all duration-300 hover:-translate-y-2 hover:border-primary/50 hover:shadow-xl hover:shadow-primary/10"
              >
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                  <item.icon className="h-6 w-6" />
                </span>
                <p className="mt-5 text-xs font-semibold tracking-widest text-muted-foreground">
                  0{i + 1}
                </p>
                <h3 className="mt-1 text-lg font-bold">{item.titulo}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.texto}</p>
              </Card>
            ))}
          </div>
        </section>

        <section
          aria-labelledby="visao-titulo"
          className="grid items-center gap-8 rounded-[2rem] border border-border bg-card p-5 md:grid-cols-2 md:p-10"
        >
          <div>
            <p className="eyebrow">Visão operacional</p>
            <h2 id="visao-titulo" className="mt-2 text-3xl font-bold tracking-tight md:text-4xl">
              Do lançamento diário ao planejamento do próximo passo
            </h2>
            <p className="mt-4 leading-relaxed text-muted-foreground">
              O sistema reúne registros e ferramentas para você consultar o histórico, identificar
              pontos de atenção e planejar a rotina. Os resultados dependem da qualidade e da
              frequência dos dados lançados.
            </p>
            <ul className="mt-6 space-y-3 text-sm">
              {[
                "Mortalidade, pesagem e medições por lote",
                "Estoque, consumo e previsão de autonomia do silo",
                "Alertas e plano de ação baseados nos registros",
                "Relatórios e comparativos para acompanhar a evolução",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Card className="rounded-2xl p-5">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">
                <BarChart3 className="h-5 w-5" />
              </span>
              <h3 className="mt-4 font-bold">Indicadores do lote</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Histórico, comparativos e relatórios para entender a evolução.
              </p>
            </Card>
            <Card className="rounded-2xl p-5 sm:translate-y-6">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">
                <Gauge className="h-5 w-5" />
              </span>
              <h3 className="mt-4 font-bold">Peso e conversão</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Projeções apoiadas nas pesagens e nos dados informados.
              </p>
            </Card>
            <Card className="rounded-2xl p-5">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">
                <Wheat className="h-5 w-5" />
              </span>
              <h3 className="mt-4 font-bold">Gestão de ração</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Fases, entregas, estoque e acompanhamento do silo.
              </p>
            </Card>
            <Card className="rounded-2xl p-5 sm:translate-y-6">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">
                <BrainCircuit className="h-5 w-5" />
              </span>
              <h3 className="mt-4 font-bold">Assistente inteligente</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Consulta de informações operacionais no plano Premium.
              </p>
            </Card>
          </div>
        </section>

        <section
          id="como-funciona"
          aria-labelledby="como-titulo"
          className="scroll-mt-24 space-y-7"
        >
          <div className="mx-auto max-w-2xl text-center">
            <p className="eyebrow">Comece sem complicação</p>
            <h2 id="como-titulo" className="mt-2 text-3xl font-bold tracking-tight md:text-4xl">
              Sua equipe no mesmo ritmo
            </h2>
            <p className="mt-3 text-muted-foreground">
              Uma rotina simples para colocar os registros em ordem.
            </p>
          </div>
          <ol className="grid gap-4 md:grid-cols-4">
            {FLUXO.map((passo) => (
              <li key={passo.numero}>
                <Card className="h-full rounded-2xl p-5">
                  <span className="font-display text-3xl font-extrabold text-primary/70">
                    {passo.numero}
                  </span>
                  <h3 className="mt-4 font-bold">{passo.titulo}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {passo.texto}
                  </p>
                </Card>
              </li>
            ))}
          </ol>
        </section>

        <section id="planos" aria-labelledby="planos-titulo" className="scroll-mt-24 space-y-7">
          <div className="mx-auto max-w-2xl text-center">
            <p className="eyebrow">Escolha o tamanho certo</p>
            <h2 id="planos-titulo" className="mt-2 text-3xl font-bold tracking-tight md:text-4xl">
              Um plano para cada fase da granja
            </h2>
            <p className="mt-3 text-muted-foreground">
              Planos transparentes para diferentes tamanhos de operação. Um pagamento por granja,
              com acesso compartilhado pela equipe autorizada.
            </p>
          </div>
          <div className="grid items-stretch gap-5 md:grid-cols-3">
            {ORDEM_PLANOS.map((id) => {
              const plano = PLANOS[id];
              const destaque = !!plano.destaque;
              return (
                <Card
                  key={id}
                  className={`avi-plan-card group relative flex flex-col overflow-hidden rounded-3xl p-6 transition-all duration-300 hover:-translate-y-2 hover:border-primary/60 hover:shadow-2xl hover:shadow-primary/15 ${destaque ? "border-2 border-primary bg-gradient-to-b from-primary/10 via-card to-card shadow-xl shadow-primary/15 md:-translate-y-2" : "border-border/80 bg-card/90 hover:bg-card"}`}
                >
                  {destaque && (
                    <span className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-primary px-4 py-1 text-xs font-bold text-primary-foreground">
                      {plano.destaque}
                    </span>
                  )}
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <h3 className="text-2xl font-extrabold tracking-tight">{plano.nome}</h3>
                    <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-primary">
                      {id === "essencial" ? "Começar" : id === "profissional" ? "Gestão avançada" : "Completo"}
                    </span>
                  </div>
                  <p className="mt-2 min-h-12 text-sm text-muted-foreground">{plano.chamada}</p>
                  <p className="mt-5 text-4xl font-black tracking-tight text-foreground">
                    {brl(plano.precoMensal)}
                    <span className="text-sm font-medium text-muted-foreground">/mês</span>
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    aproximadamente {brl(Math.round(precoPorDia(plano) * 100) / 100)} por dia
                  </p>
                  <div className="my-5 h-px bg-border" />
                  <ul className="flex-1 space-y-3">
                    {plano.beneficios.map((beneficio) => (
                      <li
                        key={beneficio}
                        className="flex items-start gap-2 text-sm leading-relaxed"
                      >
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                        <span>{beneficio}</span>
                      </li>
                    ))}
                  </ul>
                  <Button asChild className="mt-7 h-12 w-full text-base shadow-lg shadow-primary/15 transition-transform duration-200 group-hover:scale-[1.02]">
                    <a href={linkContratar(plano.nome, brl(plano.precoMensal))} target="_blank" rel="noreferrer">
                      <MessageCircle className="mr-2 h-4 w-4" /> Adquirir agora pelo WhatsApp
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </a>
                  </Button>
                </Card>
              );
            })}
          </div>
          <div className="grid gap-4 rounded-2xl border border-border bg-muted/30 p-5 md:grid-cols-3">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <p className="text-sm">
                <strong>Todos os planos são pagos</strong>
                <br />
                <span className="text-muted-foreground">Contratação feita diretamente pelo WhatsApp, com Pix.</span>
              </p>
            </div>
            <div className="flex items-start gap-3">
              <MessageCircle className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <p className="text-sm">
                <strong>Ativação autorizada pelo responsável</strong>
                <br />
                <span className="text-muted-foreground">O acesso só é liberado depois que o pagamento for conferido e aprovado.</span>
              </p>
            </div>
            <div className="flex items-start gap-3">
              <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <p className="text-sm">
                <strong>30 dias por pagamento</strong>
                <br />
                <span className="text-muted-foreground">Sem teste grátis, renovação automática ou cobrança surpresa.</span>
              </p>
            </div>
          </div>
        </section>

        <section aria-labelledby="seguranca-titulo" className="space-y-6">
          <div className="mx-auto max-w-2xl text-center">
            <p className="eyebrow">Confiança na operação</p>
            <h2
              id="seguranca-titulo"
              className="mt-2 text-3xl font-bold tracking-tight md:text-4xl"
            >
              Tecnologia que respeita a rotina da granja
            </h2>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {CONFIANCA.map((item) => (
              <Card key={item.titulo} className="rounded-2xl p-5">
                <item.icon className="h-6 w-6 text-primary" />
                <h3 className="mt-3 font-bold">{item.titulo}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.texto}</p>
              </Card>
            ))}
          </div>
        </section>

        <section
          id="duvidas"
          aria-labelledby="duvidas-titulo"
          className="mx-auto max-w-3xl scroll-mt-24 space-y-5"
        >
          <div className="text-center">
            <p className="eyebrow">Ainda tem dúvidas?</p>
            <h2 id="duvidas-titulo" className="mt-2 text-3xl font-bold tracking-tight md:text-4xl">
              Perguntas frequentes
            </h2>
          </div>
          <div className="space-y-3">
            {PERGUNTAS.map((item) => (
              <details
                key={item.p}
                className="group rounded-xl border border-border bg-card p-4 open:border-primary/40"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                  {item.p}
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90" />
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{item.r}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="hero-central relative overflow-hidden rounded-[2rem] border border-border px-5 py-10 text-center md:px-10 md:py-14">
          <p className="eyebrow">O próximo passo começa hoje</p>
          <h2 className="mx-auto mt-2 max-w-2xl text-3xl font-extrabold tracking-tight md:text-4xl">
            Leve a gestão da sua granja para um novo nível.
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-muted-foreground">
            Conheça as ferramentas, escolha seu plano e organize os dados da próxima rotina.
          </p>
          <div className="mx-auto mt-7 flex max-w-lg flex-col justify-center gap-3 sm:flex-row">
            <Comecar texto="Acessar o sistema" className="h-12 px-7 text-base" />
            <IndicarWhatsApp className="h-12 px-7 text-base" />
          </div>
        </section>
      </main>

      <footer className="mx-auto mt-12 flex max-w-6xl flex-wrap justify-center gap-x-6 gap-y-3 border-t border-border px-4 pt-6 text-sm text-muted-foreground">
        <span>
          © {new Date().getFullYear()} {NOME_APP}
        </span>
        <a href="/privacidade" className="underline underline-offset-4 hover:text-foreground">
          Política de privacidade
        </a>
        <a href="/excluir-conta" className="underline underline-offset-4 hover:text-foreground">
          Excluir conta e dados
        </a>
        <a href="#inicio" className="underline underline-offset-4 hover:text-foreground">
          Voltar ao topo
        </a>
      </footer>
    </div>
  );
}
