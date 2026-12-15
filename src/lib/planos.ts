/**
 * Planos de assinatura do Aviário Pro: fonte única do que cada plano libera.
 * Telas (bloqueio e vitrine) e servidor (IA, voz, bot, OneDrive) consultam este arquivo.
 */

export type PlanoId = "essencial" | "profissional" | "premium";
/** Somente planos mensais. */
export type Periodo = "mensal";

export type Recurso =
  | "base" // central, lotes, lançamento rápido offline, pesagem, silo (estoque e pedido), checklist, manejo, sanidade, equipe
  | "piloto" // piloto automático, gêmeo 3D, plano do dia, notificações e comparação com lotes anteriores
  | "racao_avancada" // fases de ração, diagnóstico de conversão e peso, leitura de nota de ração
  | "abate" // planejamento de abate, densidade, cronograma de carregamento
  | "relatorios" // PDFs, ficha semanal, painel analítico, histórico, comparativo, indicadores
  | "financeiro_lote" // custos, resultado do lote, excelência
  | "ia" // assistente IA (texto e voz), insights, análise de aves por foto
  | "whatsapp" // bot do WhatsApp com plano do dia e lançamentos
  | "integracoes"; // OneDrive, AVI Smart / automações

export type Plano = {
  id: PlanoId;
  nome: string;
  chamada: string;
  destaque?: string;
  precoMensal: number;
  maxLotesAtivos: number | null; // null = ilimitado
  recursos: Recurso[];
  beneficios: string[];
};

const BASE: Recurso[] = ["base"];
const PRO: Recurso[] = [
  ...BASE,
  "piloto",
  "racao_avancada",
  "abate",
  "relatorios",
  "financeiro_lote",
];
const PREMIUM: Recurso[] = [...PRO, "ia", "whatsapp", "integracoes"];

export const PLANOS: Record<PlanoId, Plano> = {
  essencial: {
    id: "essencial",
    nome: "Essencial",
    chamada: "Organize o lote e nunca perca um lançamento",
    precoMensal: 19.9,
    maxLotesAtivos: 1,
    recursos: BASE,
    beneficios: [
      "1 lote ativo",
      "Lançamento do dia em segundos, até sem internet",
      "Pesagem guiada com uniformidade e CV",
      "Silo ao vivo: estoque, autonomia e pedido pelo WhatsApp",
      "Checklist, manejo diário e calendário sanitário",
      "Equipe da granja no mesmo código",
    ],
  },
  profissional: {
    id: "profissional",
    nome: "Profissional",
    chamada: "Mais peso, melhor conversão e o melhor dia de abate",
    destaque: "Mais escolhido",
    precoMensal: 39.9,
    maxLotesAtivos: 4,
    recursos: PRO,
    beneficios: [
      "Tudo do Essencial, com até 4 lotes ativos",
      "Piloto automático com plano de ação diário e alertas no celular",
      "Gêmeo digital 3D do galpão",
      "Fases de ração e diagnóstico de conversão e peso",
      "Planejamento de abate: dia ótimo, jejum, caixas e caminhões",
      "Relatórios em PDF, comparativo e histórico de lotes",
      "Custos e resultado do lote",
    ],
  },
  premium: {
    id: "premium",
    nome: "Premium",
    chamada: "Seu técnico de bolso com inteligência artificial",
    precoMensal: 69.9,
    maxLotesAtivos: null,
    recursos: PREMIUM,
    beneficios: [
      "Tudo do Profissional, com lotes ilimitados",
      "Assistente IA por texto e voz com os dados do seu lote",
      "Análise das aves por foto",
      "Bot do WhatsApp: plano do dia e lançamentos por mensagem",
      "Integrações: OneDrive e consultor AVI Smart",
      "Suporte prioritário",
    ],
  },
};

export const ORDEM_PLANOS: PlanoId[] = ["essencial", "profissional", "premium"];
export const DIAS_TESTE_GRATIS = 7;

/** IDs dos produtos de assinatura no Google Play (um produto por plano e período). */
export const produtoPlay = (plano: PlanoId, periodo: Periodo = "mensal") =>
  `aviario_${plano}_${periodo}`;

export function lerProdutoPlay(id: string): { plano: PlanoId; periodo: Periodo } | null {
  const m = /^aviario_(essencial|profissional|premium)_(mensal)$/.exec(id);
  return m ? { plano: m[1] as PlanoId, periodo: m[2] as Periodo } : null;
}

export const TODOS_PRODUTOS_PLAY = ORDEM_PLANOS.map((p) => produtoPlay(p));

export function planoLibera(plano: PlanoId | null, recurso: Recurso): boolean {
  return !!plano && PLANOS[plano].recursos.includes(recurso);
}

/** Menor plano que libera o recurso (para a mensagem de "disponível no plano X"). */
export function planoMinimo(recurso: Recurso): PlanoId {
  return ORDEM_PLANOS.find((p) => PLANOS[p].recursos.includes(recurso)) ?? "premium";
}

export function cabeLote(plano: PlanoId | null, lotesAtivos: number): boolean {
  if (!plano) return false;
  const max = PLANOS[plano].maxLotesAtivos;
  return max === null || lotesAtivos < max;
}

/** Recurso exigido por cada tela (rotas não listadas fazem parte do plano base). */
export const RECURSO_DA_ROTA: Record<string, Recurso> = {
  "/painel-analitico": "relatorios",
  "/relatorios": "relatorios",
  "/ficha-lote": "relatorios",
  "/comparativo-lotes": "relatorios",
  "/historico-lotes": "relatorios",
  "/indicadores": "relatorios",
  "/excelencia-lote": "financeiro_lote",
  "/custos": "financeiro_lote",
  "/financeiro-lote": "financeiro_lote",
  "/planejamento-abate": "abate",
  "/agro-ia": "ia",
  "/analise-aves": "ia",
  "/automacoes": "integracoes",
};

export function recursoDaRota(pathname: string): Recurso {
  const base = "/" + (pathname.split("/")[1] ?? "");
  return RECURSO_DA_ROTA[base] ?? "base";
}

// ── Estado da assinatura ────────────────────────────────────────

export type StatusAssinatura =
  "ativa" | "teste" | "carencia" | "suspensa" | "pausada" | "cancelada" | "expirada" | "pendente";

export type Assinatura = {
  plano: PlanoId;
  status: StatusAssinatura;
  origem: "google_play" | "cortesia" | "mercado_pago";
  expiraEm: string | null;
  autoRenova: boolean;
};

/**
 * Dá acesso: ativa, teste grátis, período de carência do Google Play, cortesia válida,
 * e cancelada até o fim do período já pago (o Play mantém o direito até expirar).
 */
export function temAcesso(a: Assinatura | null, agora = new Date()): boolean {
  if (!a) return false;
  const dentroDoPrazo = !a.expiraEm || new Date(a.expiraEm).getTime() > agora.getTime();
  if (a.origem === "cortesia") return a.status === "ativa" && dentroDoPrazo;
  if (a.status === "ativa" || a.status === "teste" || a.status === "carencia")
    return dentroDoPrazo || a.status === "carencia";
  if (a.status === "cancelada") return !!a.expiraEm && dentroDoPrazo;
  return false;
}

export const planoEfetivo = (a: Assinatura | null, agora = new Date()): PlanoId | null =>
  temAcesso(a, agora) ? a!.plano : null;

export const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
/** Preço por dia no plano mensal, para a vitrine ("cerca de R$ 0,66 por dia"). */
export const precoPorDia = (p: Plano) => p.precoMensal / 30;

/** Dias até a assinatura vencer (arredonda para cima); null quando não vence (cortesia sem prazo). */
export function diasParaVencer(a: Assinatura | null, agora = new Date()): number | null {
  if (!a?.expiraEm) return null;
  return Math.ceil((new Date(a.expiraEm).getTime() - agora.getTime()) / 86_400_000);
}
