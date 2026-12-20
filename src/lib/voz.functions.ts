import { createServerFn } from "@tanstack/react-start";

/**
 * A conversa por voz depende do serviço de voz configurado no servidor (gateway do Lovable).
 * Sem ele a tela mostra só o assistente por texto, em vez de um botão que sempre falha.
 */
export const vozDisponivel = createServerFn({ method: "GET" }).handler(async () => {
  const { getLiveConfig } = await import("@/lib/live-relay.server");
  try {
    getLiveConfig();
    return true;
  } catch {
    return false;
  }
});
