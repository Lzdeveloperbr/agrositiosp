// Cliente Supabase do navegador, um por código de granja (envia x-fazenda-codigo em todo pedido).
//
// O app não usa o login do Supabase: o acesso vem do código da granja e do RLS. Por isso o
// navegador monta só as partes que usa — tabelas e funções (PostgREST) e tempo real — em vez
// do pacote completo, cujo módulo de login é a maior parte dele e pesava no primeiro
// carregamento em internet rural. O cliente de arquivos (fotos) é carregado só quando alguém
// envia uma foto (armazenamentoNuvem). Os cabeçalhos são os mesmos que o supabase-js envia
// sem sessão: apikey e Authorization com a chave publicável.
import { PostgrestClient } from "@supabase/postgrest-js";
import { RealtimeClient } from "@supabase/realtime-js";
import type { SupabaseClient } from "@supabase/supabase-js";

/** O que o app usa do Supabase no navegador; o cliente completo do servidor também serve. */
export type ClienteNuvem = Pick<SupabaseClient, "from" | "rpc" | "channel" | "removeChannel">;

const URL_NUVEM = import.meta.env.VITE_SUPABASE_URL!;
const CHAVE = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY!;

function urlServico(url: string, caminho: string): string {
  return new URL(caminho, url.endsWith("/") ? url : `${url}/`).href;
}

function cabecalhos(codigo: string | null): Record<string, string> {
  return codigo ? { "x-fazenda-codigo": codigo } : {};
}

function fetchComChave(chave: string): typeof fetch {
  return (entrada, init) => {
    const headers = new Headers(init?.headers);
    if (!headers.has("apikey")) headers.set("apikey", chave);
    if (!headers.has("Authorization")) headers.set("Authorization", `Bearer ${chave}`);
    return fetch(entrada, { ...init, headers });
  };
}

/** Só tabelas e funções (sem tempo real) de um projeto Supabase, pelo código da granja. */
export function clienteRest(url: string, chave: string, codigo: string | null) {
  return new PostgrestClient(urlServico(url, "rest/v1"), {
    headers: cabecalhos(codigo),
    schema: "public",
    fetch: fetchComChave(chave),
  });
}

function criarCliente(codigo: string | null): ClienteNuvem {
  const rest = clienteRest(URL_NUVEM, CHAVE, codigo);
  const urlTempoReal = new URL(urlServico(URL_NUVEM, "realtime/v1"));
  urlTempoReal.protocol = urlTempoReal.protocol.replace("http", "ws");
  const realtime = new RealtimeClient(urlTempoReal.href, {
    headers: cabecalhos(codigo),
    fetch: fetchComChave(CHAVE),
    accessToken: async () => CHAVE,
    params: { apikey: CHAVE, eventsPerSecond: 10 },
  });
  return {
    from: rest.from.bind(rest),
    rpc: rest.rpc.bind(rest),
    channel: (nome, opcoes = { config: {} }) => realtime.channel(nome, opcoes),
    removeChannel: (canal) => realtime.removeChannel(canal),
  };
}

const cache = new Map<string, ClienteNuvem>();

export function getCloudClient(codigo: string | null): ClienteNuvem {
  const k = codigo ?? "_anon_";
  let client = cache.get(k);
  if (!client) {
    client = criarCliente(codigo);
    cache.set(k, client);
  }
  return client;
}

// Cliente "público" sem header — usado para entrar/criar fazenda (chama RPCs SECURITY DEFINER).
export const publicClient = getCloudClient(null);

/** Cliente de arquivos (bucket de fotos), baixado só na hora de enviar uma foto. */
export async function armazenamentoNuvem(codigo: string | null) {
  const { StorageClient } = await import("@supabase/storage-js");
  return new StorageClient(
    urlServico(URL_NUVEM, "storage/v1"),
    cabecalhos(codigo),
    fetchComChave(CHAVE),
  );
}
