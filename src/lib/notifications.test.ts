import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

function memoria(): Storage {
  const dados = new Map<string, string>();
  return {
    get length() {
      return dados.size;
    },
    clear: () => dados.clear(),
    key: (i) => [...dados.keys()][i] ?? null,
    getItem: (k) => dados.get(k) ?? null,
    setItem: (k, v) => void dados.set(k, String(v)),
    removeItem: (k) => void dados.delete(k),
  };
}

/** Navegador com a API de notificações; o construtor falha como no Chrome do Android. */
function navegador({
  permissao = "granted",
  construtorFunciona = false,
  registro,
}: {
  permissao?: NotificationPermission;
  construtorFunciona?: boolean;
  registro?: { register: ReturnType<typeof vi.fn> };
}) {
  const criados: unknown[][] = [];
  const Construtor = vi.fn(function (this: unknown, ...args: unknown[]) {
    if (!construtorFunciona) throw new TypeError("Illegal constructor");
    criados.push(args);
  });
  Object.assign(Construtor, { permission: permissao });
  vi.stubGlobal("Notification", Construtor);
  vi.stubGlobal("window", { isSecureContext: true, Notification: Construtor });
  vi.stubGlobal("localStorage", memoria());
  const ouvintes: ((e: MessageEvent) => void)[] = [];
  vi.stubGlobal("navigator", {
    serviceWorker: registro && {
      register: registro.register,
      addEventListener: (_: string, f: (e: MessageEvent) => void) => ouvintes.push(f),
      removeEventListener: (_: string, f: (e: MessageEvent) => void) =>
        ouvintes.splice(ouvintes.indexOf(f), 1),
    },
  });
  return { criados, ouvintes };
}

function swAtivo(showNotification = vi.fn().mockResolvedValue(undefined)) {
  const reg = { active: {}, showNotification };
  return { register: vi.fn().mockResolvedValue(reg), showNotification };
}

beforeEach(() => {
  vi.resetModules();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("notificar", () => {
  it("no celular mostra pelo service worker, com a tela do aviso, uma vez por dia", async () => {
    const sw = swAtivo();
    navegador({ registro: sw });
    const { notificar } = await import("./notifications");
    expect(await notificar("chat:1", "💬 Equipe", "Ração chegou", "/chat")).toBe(true);
    expect(sw.showNotification).toHaveBeenCalledWith(
      "💬 Equipe",
      expect.objectContaining({ body: "Ração chegou", tag: "chat:1", data: { url: "/chat" } }),
    );
    expect(await notificar("chat:1", "💬 Equipe", "Ração chegou", "/chat")).toBe(false);
    expect(sw.showNotification).toHaveBeenCalledTimes(1);
    expect(sw.register).toHaveBeenCalledTimes(1);
  });

  it("sem service worker usa o aviso do navegador (computador)", async () => {
    const { criados } = navegador({ construtorFunciona: true });
    const { notificar } = await import("./notifications");
    expect(await notificar("estoque-baixo", "📦 Estoque baixo", "2 itens", "/estoque")).toBe(true);
    expect(criados).toHaveLength(1);
    expect(criados[0][0]).toBe("📦 Estoque baixo");
  });

  it("aviso que não saiu não fica marcado: tenta de novo na próxima checagem", async () => {
    const sw = swAtivo(vi.fn().mockRejectedValue(new Error("sem permissão no sistema")));
    navegador({ registro: sw });
    const { notificar } = await import("./notifications");
    expect(await notificar("tarefa-alta", "Tarefas", "1 tarefa")).toBe(false);
    expect(await notificar("tarefa-alta", "Tarefas", "1 tarefa")).toBe(false);
    expect(sw.showNotification).toHaveBeenCalledTimes(2);
  });

  it("sem permissão não registra nem mostra nada", async () => {
    const sw = swAtivo();
    navegador({ permissao: "default", registro: sw });
    const { notificar } = await import("./notifications");
    expect(await notificar("chat:2", "💬", "Oi")).toBe(false);
    expect(sw.register).not.toHaveBeenCalled();
  });
});

describe("registrarServiceWorker", () => {
  it("depois de uma falha (sem sinal), tenta registrar de novo", async () => {
    const reg = { active: {}, showNotification: vi.fn() };
    const register = vi.fn().mockRejectedValueOnce(new TypeError("offline")).mockResolvedValue(reg);
    navegador({ registro: { register } });
    const { registrarServiceWorker } = await import("./notifications");
    expect(await registrarServiceWorker()).toBeNull();
    expect(await registrarServiceWorker()).toBe(reg);
    expect(await registrarServiceWorker()).toBe(reg);
    expect(register).toHaveBeenCalledTimes(2);
  });
});

describe("aoTocarNotificacao", () => {
  it("abre só telas do próprio app pedidas pelo service worker", async () => {
    const { ouvintes } = navegador({ registro: swAtivo() });
    const { aoTocarNotificacao } = await import("./notifications");
    const abrir = vi.fn();
    const parar = aoTocarNotificacao(abrir);
    const enviar = (data: unknown) => ouvintes.forEach((f) => f({ data } as MessageEvent));
    enviar({ tipo: "abrir-tela", url: "/chat" });
    enviar({ tipo: "abrir-tela", url: "//outro-site.example" });
    enviar({ tipo: "abrir-tela", url: "https://outro-site.example/" });
    enviar({ tipo: "outra-coisa", url: "/silo" });
    enviar(null);
    expect(abrir).toHaveBeenCalledTimes(1);
    expect(abrir).toHaveBeenCalledWith("/chat");
    parar();
    expect(ouvintes).toHaveLength(0);
  });
});
