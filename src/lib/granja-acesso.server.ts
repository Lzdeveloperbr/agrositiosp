/**
 * Acesso do servidor aos dados de uma granja pelo código (o mesmo acesso do app, sujeito
 * ao RLS). O Aviário Pro é gratuito: as funções do servidor (IA, voz, bot do WhatsApp,
 * OneDrive, leitura de nota) só exigem um código de granja válido, para que ninguém use
 * os recursos do servidor sem ter uma granja.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export function clienteDaGranja(codigo: string, signal?: AbortSignal): SupabaseClient<Database> {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("Não foi possível conectar aos dados da granja.");
  const code = codigo.trim().toUpperCase();
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`)
          headers.delete("Authorization");
        headers.set("apikey", key);
        headers.set("x-fazenda-codigo", code);
        return fetch(input, { ...init, headers, signal });
      },
    },
  });
}

/** Código ausente ou que não abre nenhuma granja. */
export class AcessoGranjaError extends Error {}

export type GranjaDoCodigo = { id: string; nome: string };

/** Confere o código na função entrar_fazenda (a mesma do app) e devolve a granja. */
export async function exigirGranja(
  client: SupabaseClient<Database>,
  codigo: string,
): Promise<GranjaDoCodigo> {
  const { data, error } = await client.rpc("entrar_fazenda", {
    p_codigo: codigo.trim().toUpperCase(),
  });
  if (error) throw new Error("Não foi possível verificar o acesso à granja.");
  const granja = data?.[0];
  if (!granja?.id)
    throw new AcessoGranjaError("Código da granja inválido. Entre na granja de novo.");
  return { id: granja.id, nome: granja.nome || "Granja" };
}

/** Atalho: valida o formato do código, confere a granja e devolve o cliente dela. */
export async function exigirGranjaPorCodigo(codigo: unknown, signal?: AbortSignal) {
  if (typeof codigo !== "string" || !codigo.trim() || codigo.length > 80)
    throw new AcessoGranjaError("Entre na granja para usar este recurso.");
  const client = clienteDaGranja(codigo, signal);
  const granja = await exigirGranja(client, codigo);
  return { client, granja };
}
