// Formulário de dados do lote (cadastro e edição): mesmos campos, mesmas regras.
import { fmtData } from "./data";
import { qtd } from "./numeros";
import type { Linhagem, Sexo } from "./silo";
import type { Lote } from "./types";

export type FormLote = {
  numero: string;
  dataEntrada: string;
  quantidadeInicial: number;
  integradora: string;
  linhagem: Linhagem;
  sexo: Sexo;
  galpao: string;
  previsaoAbateDias: number;
  percentualLucro: number;
};

/**
 * Valores de um lote novo: repete integradora, linhagem, sexo, prazo de abate e percentual do
 * lote mais recente da granja (o próximo lote costuma ser igual); sem lotes, valores comuns.
 */
export function formNovoLote(lotes: Lote[], hoje: string): FormLote {
  const ultimo = [...lotes].sort((a, b) =>
    (b.dataEntrada || "").localeCompare(a.dataEntrada || ""),
  )[0];
  return {
    numero: "",
    dataEntrada: hoje,
    quantidadeInicial: ultimo?.quantidadeInicial ?? 0,
    integradora: ultimo?.integradora ?? "",
    linhagem: ultimo?.linhagem ?? "ross_ap95",
    sexo: ultimo?.sexo ?? "misto",
    galpao: "",
    previsaoAbateDias: ultimo?.previsaoAbateDias ?? 42,
    percentualLucro: ultimo?.percentualLucro ?? 0,
  };
}

/** Formulário com os dados de um lote existente. */
export function formDoLote(l: Lote): FormLote {
  return {
    numero: l.numero,
    dataEntrada: l.dataEntrada,
    quantidadeInicial: l.quantidadeInicial,
    integradora: l.integradora ?? "",
    linhagem: l.linhagem ?? "ross_ap95",
    sexo: l.sexo ?? "misto",
    galpao: l.galpao ?? "",
    previsaoAbateDias: l.previsaoAbateDias,
    percentualLucro: l.percentualLucro,
  };
}

/**
 * Erro do formulário em português, ou null se está certo. Na edição, `lote` traz os lançamentos
 * já feitos: a entrada não pode passar do primeiro lançamento nem as aves ficarem abaixo das baixas.
 */
export function validarFormLote(f: FormLote, hoje: string, lote?: Lote): string | null {
  if (!f.numero.trim()) return "Informe o número do lote";
  if (!f.dataEntrada) return "Informe a data de entrada";
  // Lote programado (entrada futura já cadastrada) pode seguir no futuro ao ser editado.
  const programado = !!lote && lote.dataEntrada > hoje && lote.entries.length === 0;
  if (f.dataEntrada > hoje && !programado) return "A entrada do lote não pode estar no futuro";
  const aves = Math.round(f.quantidadeInicial);
  if (!Number.isFinite(aves) || aves <= 0) return "Informe uma quantidade de aves válida";
  const prazo = Math.round(f.previsaoAbateDias);
  if (!(prazo >= 28 && prazo <= 60)) return "A previsão de abate deve ficar entre 28 e 60 dias";
  if (!(f.percentualLucro >= 0 && f.percentualLucro <= 100))
    return "O percentual deve ficar entre 0% e 100%";
  if (lote) {
    const primeiro = lote.entries
      .map((e) => e.date)
      .filter(Boolean)
      .sort()[0];
    if (primeiro && f.dataEntrada > primeiro)
      return `Há lançamentos desde ${fmtData(primeiro)}: a entrada não pode ser depois disso`;
    const baixas = lote.entries.reduce(
      (s, e) => s + (Number(e.mortalidade) || 0) + (Number(e.eliminados) || 0),
      0,
    );
    if (aves < baixas)
      return `O lote já tem ${baixas.toLocaleString("pt-BR")} baixas lançadas: as aves alojadas não podem ser menos que isso`;
  }
  return null;
}

/** Campos do formulário prontos para gravar no lote (inteiros arredondados, textos aparados). */
export function dadosDoForm(f: FormLote) {
  return {
    numero: f.numero.trim(),
    dataEntrada: f.dataEntrada,
    quantidadeInicial: Math.round(f.quantidadeInicial),
    integradora: f.integradora.trim(),
    linhagem: f.linhagem,
    sexo: f.sexo,
    // Só o número ("2") vira "Galpão 2", que é como aparece nas telas e no seletor de lote.
    galpao: /^\d+$/.test(f.galpao.trim())
      ? `Galpão ${f.galpao.trim()}`
      : f.galpao.trim() || undefined,
    previsaoAbateDias: Math.round(f.previsaoAbateDias),
    percentualLucro: f.percentualLucro,
  } satisfies Partial<Lote>;
}

/**
 * Pergunta antes de excluir um lote: diz o que vai junto (lançamentos e, pelo banco, as medições
 * de ração, água e ambiente) e lembra que encerrar tira o lote do dia a dia sem apagar nada.
 */
export function confirmacaoExcluirLote(l: Lote): string {
  const n = l.entries.length;
  const junto = n
    ? ` com ${qtd(n, "lançamento diário", "lançamentos diários")} e as medições de ração, água e ambiente`
    : "";
  return (
    `Excluir o lote ${l.numero}${junto}? Isso não pode ser desfeito.\n\n` +
    'Para tirar o lote do dia a dia e guardar o histórico, use "Encerrar".'
  );
}
