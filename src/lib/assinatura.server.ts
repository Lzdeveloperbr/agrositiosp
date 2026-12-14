/**
 * Assinatura no servidor: lê o plano da granja pelo RLS (código de acesso) e trava
 * as funções pagas (IA, voz, bot do WhatsApp, OneDrive) mesmo se alguém chamar o
 * endpoint direto, sem passar pela tela.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import {
  PLANOS,
  planoEfetivo,
  planoLibera,
  planoMinimo,
  type Assinatura,
  type Recurso,
} from "@/lib/planos";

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

export function linhaParaAssinatura(
  r: Database["public"]["Tables"]["assinaturas"]["Row"] | null,
): Assinatura | null {
  if (!r) return null;
  return {
    plano: r.plano as Assinatura["plano"],
    status: r.status as Assinatura["status"],
    origem: r.origem as Assinatura["origem"],
    expiraEm: r.expira_em,
    autoRenova: r.auto_renova,
  };
}

/** Assinatura da granja do código (via RLS: só enxerga a própria). */
export async function assinaturaDaGranja(
  client: SupabaseClient<Database>,
): Promise<Assinatura | null> {
  const { data, error } = await client.from("assinaturas").select("*").maybeSingle();
  if (error) throw new Error("Não foi possível verificar a assinatura da granja.");
  return linhaParaAssinatura(data);
}

export class SemPlanoError extends Error {}

/** Lança erro amigável quando o plano da granja não libera o recurso. */
export async function exigirRecurso(client: SupabaseClient<Database>, recurso: Recurso) {
  const plano = planoEfetivo(await assinaturaDaGranja(client));
  if (!plano)
    throw new SemPlanoError("Assinatura inativa. Assine um plano do Aviário Pro para continuar.");
  if (!planoLibera(plano, recurso))
    throw new SemPlanoError(
      `Disponível no plano ${PLANOS[planoMinimo(recurso)].nome}. Faça o upgrade em Assinatura.`,
    );
  return plano;
}

/** Atalho: valida o código da granja e exige o recurso. */
export async function exigirRecursoPorCodigo(codigo: unknown, recurso: Recurso) {
  if (typeof codigo !== "string" || !codigo.trim() || codigo.length > 80)
    throw new SemPlanoError("Entre na granja para usar este recurso.");
  return exigirRecurso(clienteDaGranja(codigo), recurso);
}
