// Números do relatório técnico do lote (PDF), tirados dos registros do próprio lote:
// diário (mortalidade, pesagens e amostras individuais) e medições do dia em lote_medicoes
// (ração e uniformidade lançadas). O que não foi medido aparece como estimado ou fica de fora,
// nunca como se fosse medição.
import { addDias, diffDias, hojeISO } from "./data";
import type { FechamentoLote } from "./fechamentoLote";
import { calcularIEP, refMortalidadeAcumPct } from "./lote-autopilot";
import { refCA, refConsumoDiaG, refPesoG, type Linhagem, type Sexo } from "./silo";
import type { Lote } from "./types";
import { estatisticaAmostra } from "./uniformidade";

/** Medição do dia do galpão usada no relatório (uma linha por lote e dia). */
export type MedicaoRelatorio = {
  data: string;
  consumo_racao_kg: number | null;
  uniformidade_pct: number | null;
};

export type DiaRelatorio = {
  date: string;
  idade: number;
  mort: number;
  mortAcum: number;
  vivas: number;
  pesoG: number | null;
  pesoRefG: number;
  /** Ganho médio por dia desde a pesagem anterior (ou desde o alojamento), em g/ave/dia. */
  ganhoDiaG: number | null;
  /** Ganho por dia da curva de referência no mesmo intervalo. */
  ganhoRefG: number | null;
  /** Ração do dia: a lançada, ou a da curva da linhagem quando não houve lançamento. */
  racaoKg: number;
  racaoMedida: boolean;
  obs?: string;
};

/** medido: ração lançada em quase todos os dias; parcial: em alguns; estimado: em nenhum. */
export type FonteConsumo = "medido" | "parcial" | "estimado";

export type ComponenteNota = { id: "peso" | "viabilidade" | "ca" | "uniformidade"; label: string };

export type AnaliseRelatorioLote = {
  dias: DiaRelatorio[];
  pesagens: number;
  /** (última pesagem − peso de referência no alojamento) ÷ idade da última pesagem, como no silo. */
  gpdMedioG: number | null;
  /** Ganho por dia entre as duas últimas pesagens. */
  gpdRecenteG: number | null;
  consumo: {
    fonte: FonteConsumo;
    /** Total usado na CA: lançado (com a curva só nos dias sem lançamento) ou o estimado do fechamento. */
    totalKg: number;
    diasMedidos: number;
    diasLote: number;
    medidoKg: number;
  };
  ca: { valor: number | null; referencia: number; medida: boolean };
  /** No lote encerrado, o IEP do lote; no em andamento, o projetado para o abate (como no autopilot). */
  iep: { valor: number | null; projetado: boolean };
  uniformidade: {
    pct: number;
    cvPct: number | null;
    n: number | null;
    data: string;
    origem: "amostra" | "lancada";
  } | null;
  nota: { indice: number | null; estrelas: number; rotulo: string; componentes: ComponenteNota[] };
  picoMort: { date: string; mort: number } | null;
  mediaMortDia: number;
};

const clamp = (v: number) => Math.min(100, Math.max(0, v));
/** Mínimo de aves na amostra para medir uniformidade, igual ao autopilot. */
const MIN_AVES_AMOSTRA = 20;

export function rotuloNota(estrelas: number): string {
  return estrelas >= 5
    ? "Excelente"
    : estrelas === 4
      ? "Muito bom"
      : estrelas === 3
        ? "Bom"
        : estrelas === 2
          ? "Regular"
          : estrelas === 1
            ? "Insuficiente"
            : "Sem dados suficientes";
}

export function analisarRelatorioLote(
  lote: Lote,
  linhagem: Linhagem,
  f: FechamentoLote,
  medicoes: MedicaoRelatorio[] = [],
  hoje: string = hojeISO(),
): AnaliseRelatorioLote {
  const sexo: Sexo = lote.sexo ?? "misto";
  const ordenadas = [...lote.entries].sort((a, b) => a.date.localeCompare(b.date));
  // Mesma data de referência do fechamento: hoje, ou o último registro do lote encerrado.
  const dataRef = (lote.encerrado && ordenadas.at(-1)?.date) || hoje;
  const entries = ordenadas.filter((e) => e.date <= dataRef);

  const racaoPorData = new Map<string, number>();
  const uniformidadePorData = new Map<string, number>();
  for (const m of medicoes) {
    if (m.data < lote.dataEntrada || m.data > dataRef) continue;
    const kg = Number(m.consumo_racao_kg);
    if (m.consumo_racao_kg != null && Number.isFinite(kg) && kg > 0) racaoPorData.set(m.data, kg);
    const u = Number(m.uniformidade_pct);
    if (m.uniformidade_pct != null && Number.isFinite(u) && u > 0)
      uniformidadePorData.set(m.data, u);
  }

  // ── Série diária ──
  const pesoInicialG = refPesoG(0, linhagem, sexo);
  let mortAcum = 0;
  let anterior = { idade: 0, pesoG: pesoInicialG };
  const pesadas: { idade: number; pesoG: number }[] = [];
  const dias: DiaRelatorio[] = entries.map((e) => {
    const idade = Math.max(0, diffDias(lote.dataEntrada, e.date));
    const mort = Math.max(0, Number(e.mortalidade) || 0) + Math.max(0, Number(e.eliminados) || 0);
    mortAcum += mort;
    const vivas = Math.max(0, lote.quantidadeInicial - mortAcum);
    const pesoG = Number(e.pesoMedioG) > 0 ? Number(e.pesoMedioG) : null;
    let ganhoDiaG: number | null = null;
    let ganhoRefG: number | null = null;
    if (pesoG !== null) {
      if (idade > anterior.idade) {
        const dt = idade - anterior.idade;
        ganhoDiaG = (pesoG - anterior.pesoG) / dt;
        ganhoRefG =
          (refPesoG(idade, linhagem, sexo) - refPesoG(anterior.idade, linhagem, sexo)) / dt;
      }
      anterior = { idade, pesoG };
      pesadas.push({ idade, pesoG });
    }
    const medida = racaoPorData.get(e.date);
    return {
      date: e.date,
      idade,
      mort,
      mortAcum,
      vivas,
      pesoG,
      pesoRefG: refPesoG(idade, linhagem, sexo),
      ganhoDiaG,
      ganhoRefG,
      racaoKg: medida ?? (refConsumoDiaG(idade, linhagem, sexo) * vivas) / 1000,
      racaoMedida: medida !== undefined,
      obs: e.observacoes,
    };
  });

  const ult = pesadas.at(-1);
  const penult = pesadas.at(-2);
  const gpdMedioG = ult && ult.idade > 0 ? (ult.pesoG - pesoInicialG) / ult.idade : null;
  const gpdRecenteG =
    ult && penult && ult.idade > penult.idade
      ? (ult.pesoG - penult.pesoG) / (ult.idade - penult.idade)
      : null;

  // ── Ração: dias completos do lote (idade 0 até a véspera da data de referência) ──
  const diasLote = Math.max(0, f.idade);
  const vivasNaData = (data: string) => {
    let v = lote.quantidadeInicial;
    for (const d of dias) {
      if (d.date > data) break;
      v = d.vivas;
    }
    return v;
  };
  let diasMedidos = 0;
  let medidoKg = 0;
  let faltantesKg = 0;
  for (let i = 0; i < diasLote; i++) {
    const data = addDias(lote.dataEntrada, i);
    const kg = racaoPorData.get(data);
    if (kg !== undefined) {
      diasMedidos++;
      medidoKg += kg;
    } else {
      faltantesKg += (refConsumoDiaG(i, linhagem, sexo) * vivasNaData(data)) / 1000;
    }
  }
  const fonte: FonteConsumo =
    diasMedidos === 0
      ? "estimado"
      : diasMedidos >= Math.max(7, Math.ceil(diasLote * 0.9))
        ? "medido"
        : "parcial";
  const totalKg = fonte === "medido" ? medidoKg + faltantesKg : f.racaoConsumidaKg;

  // ── Conversão e IEP ──
  // Referência da linhagem na mesma idade usada pelo fechamento.
  const caRef = f.caEstimado;
  const caValor = f.pesoVivoKg > 0 && totalKg > 0 ? totalKg / f.pesoVivoKg : null;
  const iep = f.encerrado
    ? {
        valor:
          caValor !== null && f.vivas > 0
            ? calcularIEP(f.viabilidade, f.pesoVivoKg / f.vivas, f.idade, caValor)
            : null,
        projetado: false,
      }
    : (() => {
        const idadeAbate = Math.max(f.idade, f.diasPrevistos);
        return {
          valor:
            f.idade > 0 && f.vivas > 0
              ? calcularIEP(
                  f.viabilidade,
                  f.pesoVivoFinalKg / f.vivas,
                  idadeAbate,
                  refCA(idadeAbate, linhagem, sexo),
                )
              : null,
          projetado: true,
        };
      })();

  // ── Uniformidade: lançada no dia ou calculada da amostra individual mais recente ──
  const comAmostra = entries.filter(
    (e) => (e.amostraPesagem?.filter((a) => Number(a.pesoG) > 0).length ?? 0) >= MIN_AVES_AMOSTRA,
  );
  const eAmostra = comAmostra.at(-1);
  const amostra = eAmostra
    ? estatisticaAmostra(eAmostra.amostraPesagem!.map((a) => Number(a.pesoG)).filter((p) => p > 0))
    : null;
  const dataLancada = [...uniformidadePorData.keys()].sort().at(-1);
  let uniformidade: AnaliseRelatorioLote["uniformidade"] = null;
  if (dataLancada && (!eAmostra || dataLancada >= eAmostra.date)) {
    const mesmoDia = eAmostra?.date === dataLancada && amostra;
    uniformidade = {
      pct: uniformidadePorData.get(dataLancada)!,
      cvPct: mesmoDia ? amostra.cvPct : null,
      n: mesmoDia ? amostra.n : null,
      data: dataLancada,
      origem: "lancada",
    };
  } else if (eAmostra && amostra) {
    uniformidade = {
      pct: amostra.uniformidadePct,
      cvPct: amostra.cvPct,
      n: amostra.n,
      data: eAmostra.date,
      origem: "amostra",
    };
  }

  // ── Nota geral: só com o que foi medido (sem repetir mortalidade como viabilidade) ──
  const partes: { c: ComponenteNota; peso: number; nota: number }[] = [];
  if (f.pesoMedioG) {
    const diff = f.pesoVsMetaPct;
    partes.push({
      c: { id: "peso", label: "Peso" },
      peso: 0.3,
      nota: diff >= 0 ? 100 : clamp(100 + diff * 6),
    });
  }
  if (f.idade > 0) {
    const excesso = f.mortPct - refMortalidadeAcumPct(f.idade);
    partes.push({
      c: { id: "viabilidade", label: "Viabilidade" },
      peso: 0.3,
      nota: clamp(100 - Math.max(0, excesso) * 25),
    });
  }
  if (fonte === "medido" && caValor !== null && caRef > 0) {
    const excessoPct = (caValor / caRef - 1) * 100;
    partes.push({
      c: { id: "ca", label: "CA" },
      peso: 0.25,
      nota: excessoPct <= 0 ? 100 : clamp(100 - excessoPct * 6),
    });
  }
  if (uniformidade) {
    partes.push({
      c: { id: "uniformidade", label: "Uniformidade" },
      peso: 0.15,
      nota: uniformidade.pct >= 85 ? 100 : clamp(100 - (85 - uniformidade.pct) * 4),
    });
  }
  const somaPesos = partes.reduce((s, p) => s + p.peso, 0);
  const indice =
    somaPesos > 0 ? Math.round(partes.reduce((s, p) => s + p.nota * p.peso, 0) / somaPesos) : null;
  const estrelas = indice === null ? 0 : Math.max(1, Math.min(5, Math.round(indice / 20)));

  const picoDia = dias.reduce<DiaRelatorio | null>(
    (m, d) => (d.mort > 0 && (!m || d.mort > m.mort) ? d : m),
    null,
  );

  return {
    dias,
    pesagens: pesadas.length,
    gpdMedioG,
    gpdRecenteG,
    consumo: { fonte, totalKg, diasMedidos, diasLote, medidoKg },
    ca: { valor: caValor, referencia: caRef, medida: fonte === "medido" },
    iep,
    uniformidade,
    nota: {
      indice,
      estrelas,
      rotulo: rotuloNota(estrelas),
      componentes: partes.map((p) => p.c),
    },
    picoMort: picoDia ? { date: picoDia.date, mort: picoDia.mort } : null,
    mediaMortDia: f.idade > 0 ? f.baixas / f.idade : 0,
  };
}
