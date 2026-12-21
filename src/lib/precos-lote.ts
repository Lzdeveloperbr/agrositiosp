// Preços de mercado dos lotes (pintinho, ração, kg vivo, outros custos e participação), digitados em
// "Resultado do lote" ou no fechamento da ficha do lote e guardados só neste aparelho: nunca viram
// registro da granja. Telas e PDFs leem daqui, para o mesmo lote não mostrar receita e lucro
// diferentes em cada lugar.

export type PrecosLote = {
  precoPintinho: number; // R$ por pintinho
  precoRacaoKg: number; // R$ por kg de ração
  outrosCustos: number; // R$ no lote (medicamento, energia, gás...)
  precoKgVivo: number; // R$ por kg vivo
  participacaoPct: number; // % do produtor sobre a receita
};

/** Valores de exemplo usados enquanto o produtor não digita os seus. */
export const PRECOS_LOTE_PADRAO: PrecosLote = {
  precoPintinho: 2.8,
  precoRacaoKg: 2.5,
  outrosCustos: 0,
  precoKgVivo: 5.5,
  participacaoPct: 14,
};

const CHAVE = "agro:financeiro-lote:params";
const CAMPOS = Object.keys(PRECOS_LOTE_PADRAO) as (keyof PrecosLote)[];

/** Só o que está salvo neste aparelho, sem os valores de exemplo. */
function lerSalvos(): Partial<PrecosLote> {
  if (typeof localStorage === "undefined") return {};
  try {
    const bruto = JSON.parse(localStorage.getItem(CHAVE) || "{}") as Record<string, unknown> | null;
    const salvos: Partial<PrecosLote> = {};
    for (const k of CAMPOS) {
      const v = bruto?.[k];
      if (v === null || v === undefined || v === "") continue;
      const n = Number(v);
      if (Number.isFinite(n) && n >= 0) salvos[k] = n;
    }
    return salvos;
  } catch {
    return {};
  }
}

export function lerPrecosLote(): PrecosLote {
  return { ...PRECOS_LOTE_PADRAO, ...lerSalvos() };
}

/** Grava só os campos mudados, sem fixar os valores de exemplo dos outros. */
export function salvarPrecosLote(mudanca: Partial<PrecosLote>) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify({ ...lerSalvos(), ...mudanca }));
  } catch {
    /* sem armazenamento: o cálculo segue só na tela aberta */
  }
}

/**
 * Preço do kg vivo das contas dos lotes: o digitado neste aparelho (zero, com o campo apagado, conta
 * como digitado) ou o de exemplo. `exemplo` vale pelo valor, porque versões antigas gravavam os
 * valores de exemplo só de abrir a tela.
 */
export function precoKgVivoAtual(): { valor: number; exemplo: boolean } {
  const valor = lerSalvos().precoKgVivo ?? PRECOS_LOTE_PADRAO.precoKgVivo;
  return { valor, exemplo: valor === PRECOS_LOTE_PADRAO.precoKgVivo };
}

/** Preços para fechamentoLote: os mesmos de "Resultado do lote", para qualquer lote. */
export function custosDosLotes() {
  const p = lerPrecosLote();
  return {
    precoPintinho: p.precoPintinho,
    precoRacaoKg: p.precoRacaoKg,
    outrosCustos: p.outrosCustos,
    precoKgVivo: p.precoKgVivo,
  };
}
