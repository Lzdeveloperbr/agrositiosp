// Lembretes mensais recorrentes (energia dia 30, internet dia 14, etc).
// Armazenados em localStorage por fazenda. Avisos pelo service worker do app (notifications).
import { useEffect, useState, useCallback } from "react";
import { hojeISO } from "@/lib/data";
import { exibirNotificacao } from "@/lib/notifications";

export type Lembrete = {
  id: string;
  titulo: string;
  descricao?: string;
  dia: number; // dia do mês (1-31)
  categoria:
    "energia" | "agua" | "internet" | "telefone" | "imposto" | "salario" | "racao" | "outro";
  ativo: boolean;
  notificar: boolean;
  ultimaNotificacao?: string; // YYYY-MM-DD para evitar repetir no mesmo dia
};

const PADRAO: Omit<Lembrete, "id">[] = [
  {
    titulo: "Leitura dos relógios de energia",
    descricao: "Anotar leitura dos 3 medidores",
    dia: 30,
    categoria: "energia",
    ativo: true,
    notificar: true,
  },
  {
    titulo: "Pagar internet",
    descricao: "Vencimento mensal",
    dia: 14,
    categoria: "internet",
    ativo: true,
    notificar: true,
  },
  {
    titulo: "Pagar conta de luz",
    descricao: "Vencimento mensal",
    dia: 10,
    categoria: "energia",
    ativo: true,
    notificar: true,
  },
];

function key(fazendaId: string) {
  return `lembretes:${fazendaId}`;
}

export function carregarLembretes(fazendaId: string): Lembrete[] {
  try {
    const raw = localStorage.getItem(key(fazendaId));
    if (!raw) {
      const seed = PADRAO.map((p) => ({ ...p, id: crypto.randomUUID() }));
      localStorage.setItem(key(fazendaId), JSON.stringify(seed));
      return seed;
    }
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export function salvarLembretes(fazendaId: string, ls: Lembrete[]) {
  localStorage.setItem(key(fazendaId), JSON.stringify(ls));
}

export function useLembretes(fazendaId: string | null) {
  const [items, setItems] = useState<Lembrete[]>([]);
  useEffect(() => {
    if (!fazendaId) return;
    setItems(carregarLembretes(fazendaId));
  }, [fazendaId]);
  const set = useCallback(
    (updater: Lembrete[] | ((prev: Lembrete[]) => Lembrete[])) => {
      setItems((prev) => {
        const next = typeof updater === "function" ? updater(prev) : updater;
        if (fazendaId) salvarLembretes(fazendaId, next);
        return next;
      });
    },
    [fazendaId],
  );
  return [items, set] as const;
}

/**
 * Dia em que o lembrete cai no mês dado (mês de 0 a 11): o dia 31 vira 30 em abril e o
 * dia 30 vira 28 ou 29 em fevereiro, para nenhum lembrete de fim de mês ficar sem aviso.
 */
export function diaNoMes(dia: number, ano: number, mes: number): number {
  const ultimo = new Date(ano, mes + 1, 0).getDate();
  return Math.min(Math.max(1, Math.round(dia)), ultimo);
}

export function lembretesDoDia(items: Lembrete[], hoje = new Date()) {
  const dia = hoje.getDate();
  return items.filter(
    (l) => l.ativo && diaNoMes(l.dia, hoje.getFullYear(), hoje.getMonth()) === dia,
  );
}

/** Próxima data de cada lembrete ativo (este mês ou o seguinte) dentro da janela. */
export function proximosLembretes(items: Lembrete[], janelaDias = 7, hoje = new Date()) {
  const base = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  return items
    .filter((l) => l.ativo)
    .map((l) => {
      let data = new Date(
        base.getFullYear(),
        base.getMonth(),
        diaNoMes(l.dia, base.getFullYear(), base.getMonth()),
      );
      if (data < base) {
        const ano = base.getMonth() === 11 ? base.getFullYear() + 1 : base.getFullYear();
        const mes = (base.getMonth() + 1) % 12;
        data = new Date(ano, mes, diaNoMes(l.dia, ano, mes));
      }
      const diasAte = Math.round((data.getTime() - base.getTime()) / 86_400_000);
      return { lembrete: l, diasAte, data };
    })
    .filter((x) => x.diasAte >= 0 && x.diasAte <= janelaDias)
    .sort((a, b) => a.diasAte - b.diasAte);
}

// ===== Notificações =====
export async function pedirPermissaoNotificacao(): Promise<NotificationPermission> {
  if (typeof Notification === "undefined") return "denied";
  if (Notification.permission === "granted") return "granted";
  if (Notification.permission === "denied") return "denied";
  return Notification.requestPermission();
}

export function dispararNotificacao(titulo: string, body: string) {
  void exibirNotificacao(titulo, { corpo: body, tag: titulo, url: "/lembretes" });
}

// Verifica e dispara notificações para os lembretes de hoje (uma vez por dia)
export function verificarENotificar(fazendaId: string) {
  // Sem permissão o aviso não sai: o lembrete fica para quando a pessoa ativar.
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  const items = carregarLembretes(fazendaId);
  const hoje = hojeISO();
  const doDia = lembretesDoDia(items);
  let alterado = false;
  for (const l of doDia) {
    if (!l.notificar) continue;
    if (l.ultimaNotificacao === hoje) continue;
    dispararNotificacao(`📌 ${l.titulo}`, l.descricao || "Lembrete de hoje");
    l.ultimaNotificacao = hoje;
    alterado = true;
  }
  if (alterado) salvarLembretes(fazendaId, items);
}
