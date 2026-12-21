import { hojeISO } from "@/lib/data";
// Notificações locais, com o app aberto ou instalado em primeiro plano (sem push, que exigiria
// FCM). Saem pelo service worker do app: no Chrome do Android `new Notification()` nem existe
// ("Illegal constructor"), e era por isso que nenhum aviso aparecia no celular.
// Persiste IDs já notificados em localStorage.

const KEY = "agro:notif-sent";

function getSent(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "{}");
  } catch {
    return {};
  }
}
function setSent(map: Record<string, number>) {
  try {
    localStorage.setItem(KEY, JSON.stringify(map));
  } catch {
    /* falha de armazenamento/leitura ignorada de propósito: a tela segue sem esse dado */
  }
}

export function notifSupportada(): boolean {
  return typeof window !== "undefined" && "Notification" in window;
}

export function notifPermissao(): NotificationPermission | "unsupported" {
  if (!notifSupportada()) return "unsupported";
  return Notification.permission;
}

export async function pedirPermissao(): Promise<NotificationPermission | "unsupported"> {
  if (!notifSupportada()) return "unsupported";
  if (Notification.permission === "granted" || Notification.permission === "denied")
    return Notification.permission;
  return await Notification.requestPermission();
}

let registro: Promise<ServiceWorkerRegistration | null> | null = null;

/** Registra o service worker do app (ícones em cache e notificações); uma vez por carga. */
export function registrarServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === "undefined" || !window.isSecureContext) return Promise.resolve(null);
  const sw = navigator.serviceWorker;
  if (!sw) return Promise.resolve(null);
  registro ??= sw.register("/sw.js").catch(() => {
    registro = null; // sem sinal agora, por exemplo: tenta de novo no próximo aviso
    return null;
  });
  return registro;
}

/**
 * Com o app já aberto, tocar num aviso chega aqui pelo service worker com a tela a abrir.
 * Devolve a função que para de ouvir.
 */
export function aoTocarNotificacao(abrir: (url: string) => void): () => void {
  const sw = typeof navigator === "undefined" ? undefined : navigator.serviceWorker;
  if (!sw) return () => undefined;
  const aoReceber = (e: MessageEvent) => {
    const dados = e.data as { tipo?: unknown; url?: unknown } | null;
    if (dados?.tipo !== "abrir-tela" || typeof dados.url !== "string") return;
    if (!dados.url.startsWith("/") || dados.url.startsWith("//")) return;
    abrir(dados.url);
  };
  sw.addEventListener("message", aoReceber);
  return () => sw.removeEventListener("message", aoReceber);
}

async function registroAtivo(): Promise<ServiceWorkerRegistration | null> {
  const reg = await registrarServiceWorker();
  if (!reg) return null;
  if (reg.active) return reg;
  // Recém-registrado: espera ativar, sem segurar o aviso se demorar.
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise<null>((ok) => setTimeout(() => ok(null), 4000)),
  ]);
}

/**
 * Mostra uma notificação pelo service worker (celular) ou, sem ele, pelo construtor
 * (computador). `url` é a tela aberta ao tocar no aviso.
 */
export async function exibirNotificacao(
  titulo: string,
  opcoes: { corpo: string; tag: string; url?: string; icone?: string },
): Promise<boolean> {
  if (!notifSupportada() || Notification.permission !== "granted") return false;
  const icone = opcoes.icone ?? "/icon-192.png";
  const dados: NotificationOptions = {
    body: opcoes.corpo,
    icon: icone,
    badge: icone,
    tag: opcoes.tag,
    data: { url: opcoes.url ?? "/" },
  };
  try {
    const reg = await registroAtivo();
    if (reg) {
      await reg.showNotification(titulo, dados);
      return true;
    }
  } catch {
    /* sem service worker utilizável: tenta o construtor */
  }
  try {
    new Notification(titulo, dados);
    return true;
  } catch {
    return false;
  }
}

/** Notifica uma vez por dia cada `id` (tarefas, estoque, chat, ações do lote). */
export async function notificar(
  id: string,
  titulo: string,
  corpo: string,
  url = "/",
): Promise<boolean> {
  if (!notifSupportada() || Notification.permission !== "granted") return false;
  const key = `${id}:${hojeISO()}`;
  const sent = getSent();
  if (sent[key]) return false;
  // Marca antes de mostrar: duas checagens seguidas não repetem o mesmo aviso.
  sent[key] = Date.now();
  const cutoff = Date.now() - 7 * 86400000;
  for (const k of Object.keys(sent)) if (sent[k] < cutoff) delete sent[k];
  setSent(sent);
  const ok = await exibirNotificacao(titulo, { corpo, tag: id, url });
  if (!ok) {
    const atual = getSent();
    delete atual[key];
    setSent(atual);
  }
  return ok;
}
