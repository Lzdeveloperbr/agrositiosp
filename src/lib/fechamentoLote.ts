import type { Lote } from "./types";
import { resolveLinhagem, type Linhagem } from "./linhagens";
import { diffDias, parseData } from "./data";
import { calcularResumoLote } from "./granja";
import { refCA, refConsumoAcumG, refPesoG } from "./silo";
import { PRECOS_LOTE_PADRAO } from "./precos-lote";

export type FechamentoLote = {
  loteId: string;
  numero: string;
  idade: number;
  diasPrevistos: number;
  encerrado: boolean;
  inicial: number;
  baixas: number;
  vivas: number;
  mortPct: number;
  viabilidade: number;
  pesoMedioG: number | null;
  pesoMetaG: number;
  pesoVsMetaPct: number;
  /** Peso vivo total de hoje (kg); no lote encerrado, o do fechamento. */
  pesoVivoKg: number;
  /** Peso vivo total previsto no abate (kg); no lote encerrado, o do fechamento. */
  pesoVivoFinalKg: number;
  caEstimado: number;
  racaoConsumidaKg: number;
  racaoTotalKg: number;
  racaoRestanteKg: number;
  /** R$ por kg vivo usado na receita. */
  precoKgVivo: number;
  receitaEstimada: number;
  custoPintinhos: number;
  custoRacao: number;
  custoOutros: number;
  custoTotal: number;
  lucroLiquido: number;
  lucroPorAve: number;
  margemPct: number;
};

export type CustosLote = {
  precoPintinho?: number; // R$ por pintinho
  precoRacaoKg?: number; // R$ por kg de ração
  outrosCustos?: number; // medicamento, energia, etc.
  precoKgVivo?: number; // R$ por kg vivo; sem ele, o do lote ou o de exemplo
};

export function fechamentoLote(
  lote: Lote,
  linhagem: Linhagem = resolveLinhagem(lote.linhagem),
  custos: CustosLote = {},
): FechamentoLote {
  // Telas passam os preços de precos-lote; sem eles, os valores de exemplo do app.
  const c = {
    precoPintinho: custos.precoPintinho ?? PRECOS_LOTE_PADRAO.precoPintinho,
    precoRacaoKg: custos.precoRacaoKg ?? PRECOS_LOTE_PADRAO.precoRacaoKg,
    outrosCustos: custos.outrosCustos ?? PRECOS_LOTE_PADRAO.outrosCustos,
  };
  const sexo = lote.sexo ?? "misto";
  const previsao = lote.previsaoAbateDias || 42;
  const entries = [...lote.entries].sort((a, b) => a.date.localeCompare(b.date));
  // Lote encerrado: idade congelada no último registro (não cresce com o calendário).
  const ultimaData = entries.at(-1)?.date ?? null;
  const idade =
    lote.encerrado && ultimaData
      ? Math.max(0, diffDias(lote.dataEntrada, ultimaData))
      : Math.max(0, diffDias(lote.dataEntrada));
  const diasRef = lote.encerrado ? Math.min(idade, previsao) : idade;
  const referencia = (lote.encerrado && ultimaData && parseData(ultimaData)) || new Date();
  referencia.setHours(12);
  // Mesmos motores da granja/silo: linhagem e sexo do lote, previsão ancorada nas pesagens.
  const r = calcularResumoLote(lote, linhagem, sexo, referencia);
  const baixas = r.baixas;
  const vivas = r.vivas;
  const mortPct = r.mortalidadePct;
  const viabilidade = 100 - mortPct;

  const ultPesagem = r.ultimaPesagem?.pesoG ?? null;
  // A pesagem é comparada com a referência da idade em que foi feita.
  const pesoMetaG = r.ultimaPesagem
    ? refPesoG(r.ultimaPesagem.idade, linhagem, sexo)
    : refPesoG(diasRef, linhagem, sexo);
  const pesoVsMetaPct = r.diferencaPesoPct ?? 0;
  const pesoFinalG = lote.encerrado
    ? (ultPesagem ?? refPesoG(previsao, linhagem, sexo))
    : r.pesoProjetadoHojeG;
  const pesoVivoKg = (vivas * pesoFinalG) / 1000;

  const consumoPorAve = refConsumoAcumG(diasRef, linhagem, sexo) / 1000; // kg/ave
  const consumoTotalPorAve = refConsumoAcumG(previsao, linhagem, sexo) / 1000;
  const racaoConsumidaKg = consumoPorAve * vivas;
  const racaoTotalKg = consumoTotalPorAve * lote.quantidadeInicial;
  const racaoRestanteKg = Math.max(0, racaoTotalKg - racaoConsumidaKg);
  const caEstimado = refCA(diasRef, linhagem, sexo); // CA de referência da linhagem (não medida)

  const precoKg = custos.precoKgVivo ?? (lote.precoKgVivo || PRECOS_LOTE_PADRAO.precoKgVivo);
  const pesoVivoFinalKg = lote.encerrado ? pesoVivoKg : (vivas * r.pesoProjetadoAbateG) / 1000;
  const receitaEstimada = pesoVivoFinalKg * precoKg;

  const racaoFinalKg = lote.encerrado ? racaoConsumidaKg : racaoTotalKg;
  const custoPintinhos = lote.quantidadeInicial * c.precoPintinho;
  const custoRacao = racaoFinalKg * c.precoRacaoKg;
  const custoOutros = c.outrosCustos;
  const custoTotal = custoPintinhos + custoRacao + custoOutros;
  const lucroLiquido = receitaEstimada - custoTotal;
  const lucroPorAve = vivas > 0 ? lucroLiquido / vivas : 0;
  const margemPct = receitaEstimada > 0 ? (lucroLiquido / receitaEstimada) * 100 : 0;

  return {
    loteId: lote.id,
    numero: lote.numero,
    idade,
    diasPrevistos: previsao,
    encerrado: !!lote.encerrado,
    inicial: lote.quantidadeInicial,
    baixas,
    vivas,
    mortPct,
    viabilidade,
    pesoMedioG: ultPesagem,
    pesoMetaG,
    pesoVsMetaPct,
    pesoVivoKg,
    pesoVivoFinalKg,
    caEstimado,
    racaoConsumidaKg,
    racaoTotalKg,
    racaoRestanteKg,
    precoKgVivo: precoKg,
    receitaEstimada,
    custoPintinhos,
    custoRacao,
    custoOutros,
    custoTotal,
    lucroLiquido,
    lucroPorAve,
    margemPct,
  };
}
