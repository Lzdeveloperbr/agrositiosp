import { NOME_APP } from "@/lib/legal";

/**
 * Dados da propriedade impressos no cabeçalho e no rodapé dos PDFs.
 * Cada granja preenche os seus; o que ficar em branco usa o que o app já sabe
 * (nome da granja, cidade da previsão do tempo e nome de quem está usando o aparelho).
 */
export type IdentidadeRelatorio = {
  nome: string;
  local: string;
  proprietario: string;
  responsavel: string;
};

export type IdentidadeSalva = Partial<IdentidadeRelatorio>;

export type BaseIdentidade = {
  fazendaNome?: string | null;
  cidade?: string | null;
  operador?: string | null;
};

const chave = (fazendaId: string) => `relatorio-identidade:${fazendaId}`;

const limpo = (v?: string | null) => (v ?? "").trim();

function ler(k: string): string | null {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
}

function lerJson<T>(k: string): T | null {
  const v = ler(k);
  if (!v) return null;
  try {
    return JSON.parse(v) as T;
  } catch {
    return null;
  }
}

/** Junta o que a granja preencheu com o que o app já conhece. */
export function montarIdentidade(
  salva: IdentidadeSalva | null,
  base: BaseIdentidade,
): IdentidadeRelatorio {
  return {
    nome: limpo(salva?.nome) || limpo(base.fazendaNome) || NOME_APP,
    local: limpo(salva?.local) || limpo(base.cidade),
    proprietario: limpo(salva?.proprietario),
    responsavel: limpo(salva?.responsavel) || limpo(base.operador),
  };
}

export function lerIdentidadeSalva(fazendaId: string | null): IdentidadeSalva | null {
  if (!fazendaId || typeof window === "undefined") return null;
  return lerJson<IdentidadeSalva>(chave(fazendaId));
}

/** Guarda neste aparelho; campos vazios voltam a usar o valor automático. */
export function salvarIdentidade(fazendaId: string, dados: IdentidadeSalva): boolean {
  const limpos: IdentidadeSalva = {};
  for (const k of ["nome", "local", "proprietario", "responsavel"] as const) {
    const v = limpo(dados[k]);
    if (v) limpos[k] = v;
  }
  try {
    if (Object.keys(limpos).length) localStorage.setItem(chave(fazendaId), JSON.stringify(limpos));
    else localStorage.removeItem(chave(fazendaId));
    return true;
  } catch {
    return false;
  }
}

/** Identidade da granja aberta neste aparelho, lida na hora de gerar o PDF. */
export function identidadeRelatorio(): IdentidadeRelatorio {
  if (typeof window === "undefined") return montarIdentidade(null, {});
  const coords = lerJson<{ cidade?: string }>("fazenda:coords");
  return montarIdentidade(lerIdentidadeSalva(ler("fazenda:id")), {
    fazendaNome: ler("fazenda:nome"),
    cidade: coords?.cidade,
    operador: ler("fazenda:operador"),
  });
}

/** "Granja · Cidade" sem separador sobrando quando falta a cidade. */
export function linhaPropriedade(i: IdentidadeRelatorio): string {
  return [i.nome, i.local].filter(Boolean).join(" · ");
}

/** Só o nome da cidade de "Cidade, Estado" ou "Cidade - UF". */
export function cidadeDe(local: string): string {
  return (local.split(/\s+-\s+|,/)[0] ?? "").trim();
}
