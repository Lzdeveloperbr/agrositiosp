// Lote em foco: com mais de um galpão alojado ao mesmo tempo, o usuário escolhe qual lote ativo
// as telas mostram (central, silo, ração, ambiência, manejo, abate...). A escolha fica no aparelho,
// por granja, e vale para todas as telas; sem escolha, ou se o lote escolhido foi encerrado, vale o
// lote já alojado mais recente.
import { useCallback, useMemo, useSyncExternalStore } from "react";
import { useFazenda } from "@/lib/cloud/fazenda";
import { hojeISO } from "@/lib/data";
import { useLotes } from "@/lib/state";
import type { Lote } from "@/lib/types";

const PREFIXO = "lote-foco:";
const ouvintes = new Set<() => void>();
// Cópia em memória para aparelhos sem armazenamento local (a escolha vale até recarregar).
const memoria = new Map<string, string>();

/** Lotes não encerrados: os já alojados primeiro (mais recente antes), depois os programados. */
export function ordenarAtivos(lotes: Lote[], hoje = hojeISO()): Lote[] {
  const ativos = lotes.filter((l) => !l.encerrado);
  const alojados = ativos
    .filter((l) => (l.dataEntrada || "") <= hoje)
    .sort((a, b) => (b.dataEntrada || "").localeCompare(a.dataEntrada || ""));
  const programados = ativos
    .filter((l) => (l.dataEntrada || "") > hoje)
    .sort((a, b) => (a.dataEntrada || "").localeCompare(b.dataEntrada || ""));
  return [...alojados, ...programados];
}

/** Lote mostrado: o escolhido, se ainda estiver ativo; senão o primeiro de ordenarAtivos. */
export function escolherLoteEmFoco(ativos: Lote[], escolhido: string | null): Lote | null {
  return ativos.find((l) => l.id === escolhido) ?? ativos[0] ?? null;
}

function lerEscolha(fazendaId: string | null): string | null {
  if (!fazendaId) return null;
  try {
    return localStorage.getItem(PREFIXO + fazendaId) ?? memoria.get(fazendaId) ?? null;
  } catch {
    return memoria.get(fazendaId) ?? null;
  }
}

function assinar(ouvinte: () => void) {
  ouvintes.add(ouvinte);
  const onStorage = (e: StorageEvent) => {
    if (!e.key || e.key.startsWith(PREFIXO)) ouvinte();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    ouvintes.delete(ouvinte);
    window.removeEventListener("storage", onStorage);
  };
}

export function useLoteEmFoco() {
  const { fazendaId } = useFazenda();
  const [lotes, , estado] = useLotes();
  const escolhido = useSyncExternalStore(
    assinar,
    () => lerEscolha(fazendaId),
    () => null,
  );
  const ativos = useMemo(() => ordenarAtivos(lotes), [lotes]);
  const lote = useMemo(() => escolherLoteEmFoco(ativos, escolhido), [ativos, escolhido]);
  const escolher = useCallback(
    (id: string) => {
      if (!fazendaId) return;
      memoria.set(fazendaId, id);
      try {
        localStorage.setItem(PREFIXO + fazendaId, id);
      } catch {
        /* sem armazenamento: vale a cópia em memória */
      }
      ouvintes.forEach((f) => f());
    },
    [fazendaId],
  );
  return { lote, ativos, escolher, lotes, estado };
}
