import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useFazenda } from "@/lib/cloud/fazenda";
import {
  planoEfetivo,
  planoLibera,
  type Assinatura,
  type PlanoId,
  type Recurso,
} from "@/lib/planos";

/**
 * Assinatura da granja no app. Lê a tabela `assinaturas` pelo RLS (só a própria granja).
 * Sem conexão, usa a última leitura confirmada por até 7 dias, para o granjeiro não ser
 * bloqueado no galpão sem sinal.
 */
type Ctx = {
  carregando: boolean;
  assinatura: Assinatura | null;
  plano: PlanoId | null;
  libera: (r: Recurso) => boolean;
  recarregar: () => Promise<void>;
  offline: boolean;
};

const AssinaturaCtx = createContext<Ctx | null>(null);
const VALIDADE_OFFLINE_MS = 7 * 86_400_000;
const chave = (fazendaId: string) => `assinatura:${fazendaId}`;

type Cache = { assinatura: Assinatura | null; lidoEm: number };

function lerCache(fazendaId: string): Cache | null {
  try {
    const c = JSON.parse(localStorage.getItem(chave(fazendaId)) || "null") as Cache | null;
    return c && Date.now() - c.lidoEm < VALIDADE_OFFLINE_MS ? c : null;
  } catch {
    return null;
  }
}

export function AssinaturaProvider({ children }: { children: ReactNode }) {
  const { client, fazendaId } = useFazenda();
  const [estado, setEstado] = useState<{
    carregando: boolean;
    assinatura: Assinatura | null;
    offline: boolean;
  }>({
    carregando: true,
    assinatura: null,
    offline: false,
  });

  const recarregar = useCallback(async () => {
    if (!fazendaId) return setEstado({ carregando: false, assinatura: null, offline: false });
    const { data, error } = await client.from("assinaturas").select("*").maybeSingle();
    if (error) {
      // Sem conexão: vale a última leitura confirmada (até 7 dias).
      const c = lerCache(fazendaId);
      setEstado({ carregando: false, assinatura: c?.assinatura ?? null, offline: true });
      return;
    }
    const assinatura: Assinatura | null = data
      ? {
          plano: data.plano as PlanoId,
          status: data.status as Assinatura["status"],
          origem: data.origem as Assinatura["origem"],
          expiraEm: data.expira_em,
          autoRenova: data.auto_renova,
        }
      : null;
    try {
      localStorage.setItem(
        chave(fazendaId),
        JSON.stringify({ assinatura, lidoEm: Date.now() } satisfies Cache),
      );
    } catch {
      /* armazenamento cheio: segue sem cache */
    }
    setEstado({ carregando: false, assinatura, offline: false });
  }, [client, fazendaId]);

  useEffect(() => {
    if (fazendaId) {
      const c = lerCache(fazendaId);
      if (c) setEstado({ carregando: false, assinatura: c.assinatura, offline: false });
    }
    void recarregar();
    const aoVoltar = () => {
      if (!document.hidden) void recarregar();
    };
    document.addEventListener("visibilitychange", aoVoltar);
    window.addEventListener("online", aoVoltar);
    return () => {
      document.removeEventListener("visibilitychange", aoVoltar);
      window.removeEventListener("online", aoVoltar);
    };
  }, [fazendaId, recarregar]);

  const plano = planoEfetivo(estado.assinatura);
  return (
    <AssinaturaCtx.Provider
      value={{ ...estado, plano, libera: (r) => planoLibera(plano, r), recarregar }}
    >
      {children}
    </AssinaturaCtx.Provider>
  );
}

export function useAssinatura() {
  const v = useContext(AssinaturaCtx);
  if (!v) throw new Error("useAssinatura fora do AssinaturaProvider");
  return v;
}
