import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { Lote, Medidor, Animal, DiarioEntry, Lancamento } from "./types";
import { savePdf } from "./pdfHistory";
import { fechamentoLote, type FechamentoLote } from "./fechamentoLote";
import type { FaseCalculada } from "./racao-desempenho";
import { PRECOS_LOTE_PADRAO } from "./precos-lote";
import { LINHAGEM_LABEL, resolveLinhagem, type Linhagem } from "./linhagens";
import { addDias, fmtData, hojeISO } from "@/lib/data";
import { NOME_APP } from "@/lib/legal";
import { identidadeRelatorio, linhaPropriedade } from "@/lib/relatorio-identidade";
import { decBR, numBR, qtd } from "./numeros";
import { refMortalidadeAcumPct } from "./lote-autopilot";
import { protegerTextoPdf } from "./pdf-texto";
import { analisarRelatorioLote, type MedicaoRelatorio } from "./relatorio-lote";

const BRAND = { r: 88, g: 165, b: 90 };
const INK = { r: 30, g: 41, b: 59 }; // slate-800
const MUTED = { r: 100, g: 116, b: 139 }; // slate-500
const SOFT = { r: 241, g: 245, b: 249 }; // slate-100
const LINE = { r: 226, g: 232, b: 240 }; // slate-200
const OK = { r: 22, g: 163, b: 74 };
const WARN = { r: 217, g: 119, b: 6 };
const BAD = { r: 220, g: 38, b: 38 };

type Cor = [number, number, number];
/** Título, valor, legenda e cor opcional do valor de um card. */
type Kpi = [string, string, string?, Cor?];
const COR_BRAND: Cor = [BRAND.r, BRAND.g, BRAND.b];
const COR_INK: Cor = [INK.r, INK.g, INK.b];
const COR_OK: Cor = [OK.r, OK.g, OK.b];
const COR_WARN: Cor = [WARN.r, WARN.g, WARN.b];
const COR_BAD: Cor = [BAD.r, BAD.g, BAD.b];

const sinal = (v: number) => (v > 0 ? "+" : "");
const brl = (v: number, casas = 2) =>
  v.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  });
/** kg por dia: inteiro a partir de 100 kg, com uma casa abaixo disso. */
const kgDia = (v: number) =>
  v.toLocaleString("pt-BR", { maximumFractionDigits: Math.abs(v) >= 100 ? 0 : 1 });
/** Valores dos eixos dos gráficos: menos casas quanto maior o número. */
const numEixo = (v: number) =>
  v.toLocaleString("pt-BR", {
    maximumFractionDigits: Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 10 ? 1 : 2,
  });
/** Eixo com passos redondos (1, 2, 2,5 ou 5 × 10ⁿ) cobrindo de min a max em cerca de 4 partes. */
function escalaBonita(min: number, max: number) {
  const bruto = (max - min) / 4 || 1;
  const pot = 10 ** Math.floor(Math.log10(bruto));
  const passo = [1, 2, 2.5, 5, 10].map((m) => m * pot).find((p) => p >= bruto) ?? 10 * pot;
  const lo = Math.floor(min / passo) * passo;
  const hi = Math.max(lo + passo, Math.ceil(max / passo) * passo);
  return { min: lo, max: hi, passo, partes: Math.round((hi - lo) / passo) };
}

/** Fim da última tabela desenhada pelo autoTable. */
const fimTabela = (doc: jsPDF) =>
  (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;

/** Diminui a fonte até o texto caber na largura (nomes longos de granja). */
function caberNaLargura(doc: jsPDF, texto: string, largura: number, inicial: number, minimo = 10) {
  let tamanho = inicial;
  doc.setFontSize(tamanho);
  while (tamanho > minimo && doc.getTextWidth(texto) > largura) {
    tamanho -= 1;
    doc.setFontSize(tamanho);
  }
}

/**
 * Faixa verde com os dados da granja aberta (ver relatorio-identidade) e o título do relatório.
 * Linhas sem dado preenchido não são impressas.
 */
export function cabecalhoPdf(
  doc: jsPDF,
  title: string,
  subtitle?: string,
  marca = `${NOME_APP} · Frango de Corte`,
) {
  const id = identidadeRelatorio();
  const w = doc.internal.pageSize.getWidth();
  doc.setFillColor(BRAND.r, BRAND.g, BRAND.b);
  doc.rect(0, 0, w, 32, "F");
  doc.setTextColor(255);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  const larguraMarca = doc.getTextWidth(marca);
  doc.text(marca, w - 14, 13, { align: "right" });
  doc.setFontSize(8);
  doc.text(fmtData(new Date()), w - 14, 20, { align: "right" });

  doc.setFont("helvetica", "bold");
  caberNaLargura(doc, id.nome, w - 28 - larguraMarca - 8, 18);
  doc.text(id.nome, 14, 13);
  doc.setFont("helvetica", "normal");
  if (id.local) {
    doc.setFontSize(10);
    doc.text(id.local, 14, 20);
  }
  doc.setFontSize(8);
  const pessoas = [
    id.proprietario && `Proprietário: ${id.proprietario}`,
    id.responsavel && `Responsável: ${id.responsavel}`,
  ].filter(Boolean) as string[];
  pessoas.forEach((linha, i) => doc.text(linha, 14, 26 + i * 4));

  doc.setTextColor(40);
  doc.setFontSize(16);
  doc.setFont("helvetica", "bold");
  doc.text(title, 14, 46);
  if (subtitle) {
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(110);
    doc.text(subtitle, 14, 53);
  }
  doc.setTextColor(40);
}

/** Rodapé de todas as páginas: granja, responsável, data de geração e paginação. */
export function rodapePdf(doc: jsPDF) {
  const id = identidadeRelatorio();
  const propriedade = linhaPropriedade(id);
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(140);
    const w = doc.internal.pageSize.getWidth();
    const h = doc.internal.pageSize.getHeight();
    doc.text(propriedade, 14, h - 12);
    if (id.responsavel) doc.text(`Resp.: ${id.responsavel}`, 14, h - 8);
    doc.text(`Gerado em ${new Date().toLocaleString("pt-BR")}`, w / 2, h - 8, { align: "center" });
    doc.text(`Página ${i} de ${pages}`, w - 14, h - 8, { align: "right" });
  }
}

const header = cabecalhoPdf;
const footer = rodapePdf;

// ===== Helpers do relatório do lote =====

function getLoteLinhagem(loteId: string): Linhagem {
  if (typeof window === "undefined") return "ross_ap95";
  return resolveLinhagem(localStorage.getItem("granja:linhagem:" + loteId) ?? undefined);
}
function getLoteAreaM2(loteId: string): number | undefined {
  if (typeof window === "undefined") return undefined;
  const v = localStorage.getItem("granja:areaM2:" + loteId);
  return v ? Number(v) : undefined;
}
function getLoteAbateReal(loteId: string): string | undefined {
  if (typeof window === "undefined") return undefined;
  return localStorage.getItem("granja:abateReal:" + loteId) || undefined;
}
function getLoteRemuneracao(loteId: string) {
  if (typeof window === "undefined")
    return {
      configurado: false,
      precoAve: 2.14,
      pctIntegrado: 14,
      custoEnergia: 0,
      custoCama: 0,
      custoMaoObra: 0,
      custoOutros: 0,
    };
  const n = (k: string, def: number) => {
    const v = localStorage.getItem(`granja:${k}:${loteId}`);
    return v !== null && v !== "" ? Number(v) : def;
  };
  const tem = (k: string) => {
    const v = localStorage.getItem(`granja:${k}:${loteId}`);
    return v !== null && v !== "";
  };
  return {
    // A parte do integrado só é calculada com preço por ave e percentual salvos no aparelho;
    // sem os dois, os valores abaixo são só exemplos e o PDF mostra o aviso para configurar.
    configurado: tem("precoAve") && tem("pctIntegrado"),
    precoAve: n("precoAve", 2.14),
    pctIntegrado: n("pctIntegrado", 14),
    custoEnergia: n("custoEnergia", 0),
    custoCama: n("custoCama", 0),
    custoMaoObra: n("custoMaoObra", 0),
    custoOutros: n("custoOutros", 0),
  };
}

function classificarUniformidade(cv: number): { label: string; cor: [number, number, number] } {
  if (cv <= 6) return { label: "Excelente", cor: [OK.r, OK.g, OK.b] };
  if (cv <= 8) return { label: "Muito boa", cor: [16, 185, 129] };
  if (cv <= 10) return { label: "Boa", cor: [BRAND.r, BRAND.g, BRAND.b] };
  if (cv <= 13) return { label: "Regular", cor: [WARN.r, WARN.g, WARN.b] };
  return { label: "Ruim", cor: [BAD.r, BAD.g, BAD.b] };
}

/** Classe pela uniformidade (% a ±10% da média) quando não há CV da amostra. */
function classificarUniformidadePct(pct: number): { label: string; cor: Cor } {
  if (pct >= 85) return { label: "Excelente", cor: COR_OK };
  if (pct >= 80) return { label: "Muito boa", cor: [16, 185, 129] };
  if (pct >= 75) return { label: "Boa", cor: COR_BRAND };
  if (pct >= 70) return { label: "Regular", cor: COR_WARN };
  return { label: "Ruim", cor: COR_BAD };
}

function card(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  titulo: string,
  valor: string,
  sub?: string,
  corValor?: [number, number, number],
) {
  doc.setDrawColor(LINE.r, LINE.g, LINE.b);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(x, y, w, h, 2.4, 2.4, "FD");
  doc.setFontSize(7.5);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(MUTED.r, MUTED.g, MUTED.b);
  doc.text(titulo.toUpperCase(), x + 4, y + 5.5);
  doc.setFontSize(13);
  doc.setFont("helvetica", "bold");
  const c = corValor ?? [INK.r, INK.g, INK.b];
  doc.setTextColor(c[0], c[1], c[2]);
  doc.text(valor, x + 4, y + 13);
  if (sub) {
    doc.setFontSize(7);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(MUTED.r, MUTED.g, MUTED.b);
    doc.text(sub, x + 4, y + 18);
  }
}

function secaoTitulo(doc: jsPDF, y: number, titulo: string): number {
  const w = doc.internal.pageSize.getWidth();
  doc.setFillColor(BRAND.r, BRAND.g, BRAND.b);
  doc.rect(14, y, 3, 6, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(INK.r, INK.g, INK.b);
  doc.text(titulo, 20, y + 5);
  doc.setDrawColor(LINE.r, LINE.g, LINE.b);
  doc.line(14, y + 8, w - 14, y + 8);
  return y + 13;
}

/** Estrela desenhada em vetor (a fonte padrão do PDF não tem o caractere de estrela). */
function estrela(doc: jsPDF, cx: number, cy: number, r: number) {
  const pts: [number, number][] = [];
  for (let k = 0; k < 10; k++) {
    const raio = k % 2 === 0 ? r : r * 0.42;
    const ang = -Math.PI / 2 + (k * Math.PI) / 5;
    pts.push([cx + raio * Math.cos(ang), cy + raio * Math.sin(ang)]);
  }
  const passos = pts.slice(1).map(([px, py], i) => [px - pts[i][0], py - pts[i][1]]);
  doc.lines(passos, pts[0][0], pts[0][1], [1, 1], "F", true);
}

function estrelasPdf(doc: jsPDF, x: number, y: number, n: number, passo = 7) {
  const r = passo * 0.38;
  for (let i = 0; i < 5; i++) {
    if (i < n) doc.setFillColor(245, 158, 11);
    else doc.setFillColor(203, 213, 225);
    estrela(doc, x + i * passo + r, y - r, r);
  }
}

/** Caixa cinza com uma explicação em itálico; devolve o y depois dela. */
function aviso(doc: jsPDF, y: number, texto: string): number {
  const w = doc.internal.pageSize.getWidth();
  doc.setFont("helvetica", "italic");
  doc.setFontSize(8.5);
  const linhas = doc.splitTextToSize(texto, w - 40) as string[];
  const h = 6 + linhas.length * 4.2;
  doc.setFillColor(SOFT.r, SOFT.g, SOFT.b);
  doc.roundedRect(14, y, w - 28, h, 2, 2, "F");
  doc.setTextColor(MUTED.r, MUTED.g, MUTED.b);
  doc.text(linhas, 20, y + 6.5);
  return y + h + 6;
}

// mini-gráfico de linha
function chartLinha(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  titulo: string,
  series: { nome: string; dados: number[]; cor: [number, number, number] }[],
  labels: string[],
) {
  doc.setDrawColor(LINE.r, LINE.g, LINE.b);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(x, y, w, h, 2, 2, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(INK.r, INK.g, INK.b);
  doc.text(titulo, x + 4, y + 6);

  const pad = { l: 12, r: 6, t: 12, b: 12 };
  const cx = x + pad.l,
    cy = y + pad.t;
  const cw = w - pad.l - pad.r,
    ch = h - pad.t - pad.b;

  const all = series.flatMap((s) => s.dados).filter((v) => Number.isFinite(v));
  if (!all.length) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8);
    doc.setTextColor(MUTED.r, MUTED.g, MUTED.b);
    doc.text("Sem dados suficientes", x + w / 2, y + h / 2, { align: "center" });
    return;
  }
  const esc = escalaBonita(Math.min(...all, 0), Math.max(...all, 0));
  const min = esc.min;
  const range = esc.max - esc.min;
  const n = Math.max(...series.map((s) => s.dados.length));

  // eixos
  doc.setDrawColor(LINE.r, LINE.g, LINE.b);
  doc.line(cx, cy, cx, cy + ch);
  doc.line(cx, cy + ch, cx + cw, cy + ch);

  // grid + labels
  doc.setFontSize(6);
  doc.setTextColor(MUTED.r, MUTED.g, MUTED.b);
  for (let i = 0; i <= esc.partes; i++) {
    const yy = cy + ch - (ch * i) / esc.partes;
    doc.setDrawColor(240, 244, 248);
    doc.line(cx, yy, cx + cw, yy);
    doc.text(numEixo(min + esc.passo * i), cx - 1, yy + 1.5, { align: "right" });
  }

  // linhas
  series.forEach((s) => {
    if (s.dados.length < 2) return;
    doc.setDrawColor(s.cor[0], s.cor[1], s.cor[2]);
    doc.setLineWidth(0.6);
    for (let i = 0; i < s.dados.length - 1; i++) {
      const x1 = cx + (cw * i) / Math.max(1, n - 1);
      const x2 = cx + (cw * (i + 1)) / Math.max(1, n - 1);
      const y1 = cy + ch - ((s.dados[i] - min) / range) * ch;
      const y2 = cy + ch - ((s.dados[i + 1] - min) / range) * ch;
      doc.line(x1, y1, x2, y2);
    }
  });
  doc.setLineWidth(0.2);

  // labels eixo X (a cada ~5)
  doc.setFontSize(5.5);
  doc.setTextColor(MUTED.r, MUTED.g, MUTED.b);
  const step = Math.max(1, Math.round(n / 6));
  for (let i = 0; i < n; i += step) {
    const xx = cx + (cw * i) / Math.max(1, n - 1);
    doc.text(labels[i] ?? "", xx, cy + ch + 4, { align: "center" });
  }

  // legenda
  let lx = x + w - pad.r;
  [...series].reverse().forEach((s) => {
    doc.setFillColor(s.cor[0], s.cor[1], s.cor[2]);
    doc.setFontSize(6.5);
    doc.setTextColor(MUTED.r, MUTED.g, MUTED.b);
    const tw = doc.getTextWidth(s.nome);
    lx -= tw + 6;
    doc.circle(lx, y + 6.5, 1, "F");
    doc.text(s.nome, lx + 2, y + 7);
  });
}

function chartBarras(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  titulo: string,
  dados: number[],
  labels: string[],
  cor: [number, number, number],
) {
  doc.setDrawColor(LINE.r, LINE.g, LINE.b);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(x, y, w, h, 2, 2, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(INK.r, INK.g, INK.b);
  doc.text(titulo, x + 4, y + 6);

  const pad = { l: 12, r: 6, t: 12, b: 12 };
  const cx = x + pad.l,
    cy = y + pad.t;
  const cw = w - pad.l - pad.r,
    ch = h - pad.t - pad.b;

  if (!dados.length) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8);
    doc.setTextColor(MUTED.r, MUTED.g, MUTED.b);
    doc.text("Sem dados", x + w / 2, y + h / 2, { align: "center" });
    return;
  }
  const esc = escalaBonita(0, Math.max(1, ...dados));
  const max = esc.max;
  const bw = cw / dados.length;

  doc.setFontSize(6);
  doc.setTextColor(MUTED.r, MUTED.g, MUTED.b);
  for (let i = 0; i <= esc.partes; i++) {
    const yy = cy + ch - (ch * i) / esc.partes;
    doc.setDrawColor(240, 244, 248);
    doc.line(cx, yy, cx + cw, yy);
    doc.text(numEixo(esc.passo * i), cx - 1, yy + 1.5, { align: "right" });
  }

  doc.setFillColor(cor[0], cor[1], cor[2]);
  dados.forEach((v, i) => {
    const bh = (v / max) * ch;
    doc.rect(cx + i * bw + 0.6, cy + ch - bh, Math.max(0.4, bw - 1.2), bh, "F");
  });

  doc.setFontSize(5.5);
  doc.setTextColor(MUTED.r, MUTED.g, MUTED.b);
  const step = Math.max(1, Math.round(dados.length / 6));
  for (let i = 0; i < dados.length; i += step) {
    doc.text(labels[i] ?? "", cx + i * bw + bw / 2, cy + ch + 4, { align: "center" });
  }
}

function ensurePage(doc: jsPDF, y: number, need = 40): number {
  const h = doc.internal.pageSize.getHeight();
  if (y + need > h - 20) {
    doc.addPage();
    return 46;
  }
  return y;
}

/** medicoes: ração e uniformidade lançadas no dia; null quando não puderam ser carregadas. */
export function gerarRelatorioLote(lote: Lote, medicoes: MedicaoRelatorio[] | null = []) {
  const doc = protegerTextoPdf(new jsPDF());
  const w = doc.internal.pageSize.getWidth();
  const linhagem = lote.linhagem ? resolveLinhagem(lote.linhagem) : getLoteLinhagem(lote.id);
  const sexo = lote.sexo ?? "misto";
  const sexoLabel = sexo === "femea" ? "fêmea" : sexo;
  const areaM2 = getLoteAreaM2(lote.id);
  const abateReal = getLoteAbateReal(lote.id);
  const f = fechamentoLote(lote, linhagem);
  const rem = getLoteRemuneracao(lote.id);
  // Consumo, uniformidade e nota saem dos registros do lote; o que não foi medido fica marcado.
  const a = analisarRelatorioLote(lote, linhagem, f, medicoes ?? []);
  const semMedicoes = medicoes === null;
  const { dias } = a;
  const u = a.uniformidade;
  const medido = a.consumo.fonte === "medido";
  const ca = a.ca.valor;
  const iep = a.iep.valor;
  const ultPesada = [...dias].reverse().find((d) => d.pesoG !== null) ?? null;
  const refMortPct = refMortalidadeAcumPct(f.idade);
  const diasRef = f.encerrado ? Math.min(f.idade, f.diasPrevistos) : f.idade;
  const idadeAbate = Math.max(f.idade, f.diasPrevistos);
  const pesoAbateG = f.vivas > 0 ? (f.pesoVivoFinalKg * 1000) / f.vivas : 0;

  const densidade = areaM2 && areaM2 > 0 ? f.vivas / areaM2 : null;
  const producaoPorM2 = areaM2 && areaM2 > 0 ? f.pesoVivoKg / areaM2 : null;
  const producaoPorAve = f.inicial > 0 ? f.pesoVivoKg / f.inicial : 0;
  const consumoTotalKg = a.consumo.totalKg;
  const consumoPorAveKg = f.vivas > 0 ? consumoTotalKg / f.vivas : 0;
  const consumoDiaKg = a.consumo.diasLote > 0 ? consumoTotalKg / a.consumo.diasLote : 0;

  const avesEntregues = f.vivas;
  const ganhoFrigorifico = avesEntregues * rem.precoAve;
  const receitaGranjeiro = ganhoFrigorifico * (rem.pctIntegrado / 100);
  const custosOperacionais = rem.custoEnergia + rem.custoCama + rem.custoMaoObra + rem.custoOutros;
  const lucroLiquidoGranjeiro = receitaGranjeiro - custosOperacionais;
  const receitaPorAve = avesEntregues > 0 ? receitaGranjeiro / avesEntregues : 0;
  const receitaPorKg = f.pesoVivoKg > 0 ? receitaGranjeiro / f.pesoVivoKg : 0;
  const lucroPorAve = avesEntregues > 0 ? lucroLiquidoGranjeiro / avesEntregues : 0;

  const corPeso: Cor = !f.pesoMedioG
    ? COR_INK
    : f.pesoVsMetaPct < -7
      ? COR_BAD
      : f.pesoVsMetaPct < -3
        ? COR_WARN
        : COR_OK;
  const classeUni = u
    ? u.cvPct !== null
      ? classificarUniformidade(u.cvPct)
      : classificarUniformidadePct(u.pct)
    : null;

  // ============ PÁGINA 1: Capa / Resumo ============
  header(
    doc,
    `Relatório Técnico do Lote ${lote.numero}`,
    `${lote.integradora || "Sem integradora"} · ${LINHAGEM_LABEL[linhagem]} · ${sexoLabel} · ${f.encerrado ? `Encerrado no D${f.idade}` : `Em andamento — D${f.idade}/${f.diasPrevistos}`}`,
  );

  // Faixa de avaliação
  doc.setFillColor(SOFT.r, SOFT.g, SOFT.b);
  doc.roundedRect(14, 60, w - 28, 22, 3, 3, "F");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(MUTED.r, MUTED.g, MUTED.b);
  doc.text("AVALIAÇÃO GERAL DO LOTE", 20, 68);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(a.nota.estrelas ? 20 : 14);
  doc.setTextColor(INK.r, INK.g, INK.b);
  doc.text(a.nota.rotulo, 20, 78);
  estrelasPdf(doc, w - 90, 76, a.nota.estrelas, 7);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(MUTED.r, MUTED.g, MUTED.b);
  doc.text(
    a.nota.componentes.length
      ? `Nota ${a.nota.indice}/100 · ${a.nota.componentes.map((c) => c.label).join(" · ")}`
      : "Lance o diário e as pesagens para avaliar",
    w - 90,
    80,
  );

  // Cards principais (8 cards 2x4)
  let cy = 90;
  const cw = (w - 28 - 9) / 4;
  const ch = 24;
  const kpis: Kpi[] = [
    ["Aves alojadas", numBR(f.inicial), `Alojadas em ${fmtData(lote.dataEntrada)}`],
    ["Aves vivas", numBR(f.vivas), `Viabilidade ${decBR(f.viabilidade, 1)}%`, COR_OK],
    [
      "Mortalidade",
      numBR(f.baixas),
      `${decBR(f.mortPct, 2)}% · ref. ${decBR(refMortPct, 1)}% no D${f.idade}`,
      f.mortPct > refMortPct + 1 ? COR_BAD : COR_INK,
    ],
    [
      "Idade do lote",
      `${f.idade} d`,
      f.encerrado ? "Lote encerrado" : `Abate previsto no D${f.diasPrevistos}`,
    ],
    [
      "Peso médio",
      f.pesoMedioG ? `${numBR(f.pesoMedioG)} g` : "Sem pesagem",
      ultPesada
        ? `D${ultPesada.idade} · ref. ${numBR(Math.round(f.pesoMetaG))} g (${sinal(f.pesoVsMetaPct)}${decBR(f.pesoVsMetaPct, 1)}%)`
        : "Pese uma amostra do lote",
      corPeso,
    ],
    f.encerrado
      ? [
          "Peso vivo total",
          `${numBR(Math.round(f.pesoVivoKg))} kg`,
          `${decBR(f.pesoVivoKg / 1000, 2)} t no fechamento`,
        ]
      : ["Peso vivo hoje", `${numBR(Math.round(f.pesoVivoKg))} kg`, "Projetado da última pesagem"],
    [
      "Densidade",
      densidade ? `${decBR(densidade, 1)} aves/m²` : "Não informada",
      areaM2 ? `Área ${numBR(areaM2)} m²` : "Cadastre a área do galpão",
    ],
    rem.configurado
      ? [
          "Sua parte (integrado)",
          brl(receitaGranjeiro, 0),
          `${decBR(rem.pctIntegrado, 1)}% de ${brl(rem.precoAve)} por ave`,
          COR_BRAND,
        ]
      : ["Sua parte (integrado)", "Não configurada", "Preencha na página do lote"],
  ];
  kpis.forEach((k, i) => {
    const col = i % 4,
      row = Math.floor(i / 4);
    card(doc, 14 + col * (cw + 3), cy + row * (ch + 3), cw, ch, k[0], k[1], k[2], k[3]);
  });
  cy += 2 * (ch + 3) + 4;

  // Bloco datas & contexto
  cy = secaoTitulo(doc, cy, "Datas & contexto");
  const contexto: string[][] = [
    ["Empresa integradora", lote.integradora || "Não informada"],
    ["Linhagem e sexo", `${LINHAGEM_LABEL[linhagem]} · ${sexoLabel}`],
    ...(lote.galpao ? [["Galpão", lote.galpao]] : []),
    ["Data de alojamento", fmtData(lote.dataEntrada)],
    ["Data prevista de abate", fmtData(addDias(lote.dataEntrada, lote.previsaoAbateDias))],
    ["Data real de abate", abateReal ? fmtData(abateReal) : f.encerrado ? "Não registrada" : "—"],
    ["Área do galpão", areaM2 ? `${numBR(areaM2)} m²` : "Não informada"],
    [
      "Densidade de alojamento",
      areaM2 ? `${decBR(f.inicial / areaM2, 1)} aves/m²` : "Não informada",
    ],
    ...(lote.precoKgVivo ? [["Preço R$/kg vivo", brl(lote.precoKgVivo)]] : []),
  ];
  autoTable(doc, {
    startY: cy,
    theme: "plain",
    styles: { fontSize: 8.5, cellPadding: 2 },
    columnStyles: {
      0: { fontStyle: "bold", textColor: [INK.r, INK.g, INK.b], cellWidth: 55 },
      1: { textColor: [MUTED.r, MUTED.g, MUTED.b] },
    },
    body: contexto,
  });

  // ============ PÁGINA 2: Conversão + Crescimento ============
  doc.addPage();
  let y = 46;
  y = secaoTitulo(doc, y, medido ? "Conversão alimentar" : "Conversão alimentar (estimada)");
  const ccw = (w - 28 - 6) / 3;
  const corCA: Cor | undefined =
    medido && ca !== null && a.ca.referencia > 0
      ? ca <= a.ca.referencia * 1.02
        ? COR_OK
        : ca <= a.ca.referencia * 1.06
          ? COR_WARN
          : COR_BAD
      : undefined;
  const linha1: Kpi[] = [
    [
      medido ? "CA do lote" : "CA estimada",
      ca !== null ? decBR(ca, 3) : "—",
      medido ? "Ração lançada ÷ peso vivo" : "Ração da curva ÷ peso vivo",
      corCA,
    ],
    [
      "CA de referência",
      a.ca.referencia > 0 ? decBR(a.ca.referencia, 3) : "—",
      `Curva da linhagem no D${diasRef}`,
    ],
    [
      a.iep.projetado ? "IEP projetado" : "IEP",
      iep !== null ? numBR(iep) : "—",
      a.iep.projetado ? `No abate (D${idadeAbate})` : "Índice de Eficiência Produtiva",
      iep === null ? undefined : iep >= 320 ? COR_OK : iep >= 280 ? COR_WARN : COR_BAD,
    ],
  ];
  linha1.forEach((k, i) => card(doc, 14 + i * (ccw + 3), y, ccw, ch, k[0], k[1], k[2], k[3]));
  const fonteRacao =
    a.consumo.fonte === "medido"
      ? `Lançada em ${a.consumo.diasMedidos} de ${a.consumo.diasLote} dias`
      : a.consumo.fonte === "parcial"
        ? `Estimada · lançada em ${a.consumo.diasMedidos} de ${a.consumo.diasLote} dias`
        : "Estimada pela curva da linhagem";
  const linha2: Kpi[] = [
    ["Ração consumida", `${numBR(Math.round(consumoTotalKg))} kg`, fonteRacao],
    [
      "Consumo por ave",
      `${decBR(consumoPorAveKg, 2)} kg`,
      `${numBR(Math.round(consumoPorAveKg * 1000))} g por ave viva`,
    ],
    [
      "Consumo médio por dia",
      `${numBR(Math.round(consumoDiaKg))} kg/dia`,
      f.vivas > 0 ? `${decBR((consumoDiaKg / f.vivas) * 1000, 1)} g/ave/dia` : "",
    ],
  ];
  linha2.forEach((k, i) => card(doc, 14 + i * (ccw + 3), y + ch + 3, ccw, ch, k[0], k[1], k[2]));
  y += 2 * (ch + 3) + 2;
  if (!medido) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(7.5);
    doc.setTextColor(MUTED.r, MUTED.g, MUTED.b);
    doc.text(
      semMedicoes
        ? "A ração lançada no dia não pôde ser carregada (sem conexão): consumo e CA seguem a curva da linhagem."
        : "A CA do lote só é medida com a ração lançada todo dia (Lançamento rápido); até lá, o consumo segue a curva da linhagem.",
      14,
      y + 2,
    );
    y += 5;
  }
  y += 4;

  y = secaoTitulo(doc, y, "Crescimento");
  const cwG = (w - 28 - 9) / 4;
  const growth: Kpi[] = [
    [
      "GPD médio",
      a.gpdMedioG !== null ? `${decBR(a.gpdMedioG, 1)} g/dia` : "—",
      "Desde o alojamento",
    ],
    [
      "GPD recente",
      a.gpdRecenteG !== null ? `${decBR(a.gpdRecenteG, 1)} g/dia` : "—",
      "Entre as 2 últimas pesagens",
    ],
    [
      "Peso realizado",
      f.pesoMedioG ? `${numBR(f.pesoMedioG)} g` : "—",
      ultPesada ? `Última pesagem (D${ultPesada.idade})` : "Sem pesagem",
    ],
    [
      "Peso de referência",
      ultPesada ? `${numBR(Math.round(f.pesoMetaG))} g` : "—",
      LINHAGEM_LABEL[linhagem],
    ],
    [
      "Diferença",
      f.pesoMedioG ? `${sinal(f.pesoVsMetaPct)}${decBR(f.pesoVsMetaPct, 1)}%` : "—",
      "Realizado x referência",
      corPeso,
    ],
    f.encerrado
      ? ["Idade de abate", `D${f.idade}`, abateReal ? fmtData(abateReal) : "Último registro"]
      : [
          "Peso previsto no abate",
          ultPesada && pesoAbateG > 0 ? `${numBR(Math.round(pesoAbateG))} g` : "—",
          `D${idadeAbate}, pela última pesagem`,
        ],
    ["Pesagens registradas", `${a.pesagens}`, a.pesagens ? "Pesos médios no diário" : "Nenhuma"],
    [
      "Uniformidade",
      u ? `${decBR(u.pct, 1)}%` : "Não medida",
      u
        ? u.cvPct !== null
          ? `CV ${decBR(u.cvPct, 1)}% · ${fmtData(u.data)}`
          : `Lançada em ${fmtData(u.data)}`
        : "Sem amostra individual",
      classeUni?.cor,
    ],
  ];
  growth.forEach((k, i) => {
    const col = i % 4,
      row = Math.floor(i / 4);
    card(doc, 14 + col * (cwG + 3), y + row * (ch + 3), cwG, ch, k[0], k[1], k[2], k[3]);
  });
  y += 2 * (ch + 3) + 6;

  // ============ Mortalidade + Uniformidade ============
  y = ensurePage(doc, y, 70);
  y = secaoTitulo(doc, y, "Mortalidade");
  const cwM = (w - 28 - 9) / 4;
  const mort: Kpi[] = [
    [
      "Mortalidade acumulada",
      `${numBR(f.baixas)} aves`,
      `${decBR(f.mortPct, 2)}% (mortes + eliminados)`,
      f.mortPct > refMortPct + 1 ? COR_BAD : COR_INK,
    ],
    ["Média diária", `${decBR(a.mediaMortDia, 1)} aves/dia`, `Em ${f.idade} dias de vida`],
    [
      "Pico de mortalidade",
      a.picoMort ? `${numBR(a.picoMort.mort)} aves` : "—",
      a.picoMort ? `Dia ${fmtData(a.picoMort.date)}` : "Sem baixas registradas",
    ],
    [
      "Viabilidade",
      `${decBR(f.viabilidade, 2)}%`,
      `Referência no D${f.idade}: ${decBR(100 - refMortPct, 1)}%`,
      f.viabilidade >= 100 - refMortPct ? COR_OK : COR_WARN,
    ],
  ];
  mort.forEach((k, i) => card(doc, 14 + i * (cwM + 3), y, cwM, ch, k[0], k[1], k[2], k[3]));
  y += ch + 6;

  y = secaoTitulo(doc, y, "Uniformidade");
  if (u && classeUni) {
    const cwU = (w - 28 - 6) / 3;
    const uniCards: Kpi[] = [
      ["Uniformidade", `${decBR(u.pct, 1)}%`, "Aves a ±10% da média", classeUni.cor],
      [
        "Coeficiente de variação",
        u.cvPct !== null ? `${decBR(u.cvPct, 1)}%` : "—",
        u.n
          ? `Amostra de ${u.n} aves em ${fmtData(u.data)}`
          : `Uniformidade lançada em ${fmtData(u.data)}`,
      ],
      [
        "Classificação",
        classeUni.label,
        u.cvPct !== null ? "Pelo CV da amostra" : "Pela uniformidade lançada",
        classeUni.cor,
      ],
    ];
    uniCards.forEach((k, i) => card(doc, 14 + i * (cwU + 3), y, cwU, ch, k[0], k[1], k[2], k[3]));
    y += ch + 8;
  } else {
    y = aviso(
      doc,
      y,
      "Uniformidade não medida. Pese uma amostra de 1% das aves (mínimo 50) na Pesagem Pro ou lance a uniformidade do dia.",
    );
  }

  // ============ Gráficos ============
  doc.addPage();
  y = 46;
  y = secaoTitulo(doc, y, "Evolução do desempenho");
  const gW = (w - 28 - 6) / 2;
  const gH = 55;
  const labels = dias.map((d) => `D${d.idade}`);
  const pesadas = dias.filter((d) => d.pesoG !== null);
  const rotPesadas = pesadas.map((d) => `D${d.idade}`);
  const comGanho = dias.filter((d) => d.ganhoDiaG !== null);
  const CINZA: Cor = [148, 163, 184];

  chartLinha(
    doc,
    14,
    y,
    gW,
    gH,
    "Peso (g): real x referência",
    [
      { nome: "Real", dados: pesadas.map((d) => d.pesoG as number), cor: COR_BRAND },
      { nome: "Referência", dados: pesadas.map((d) => d.pesoRefG), cor: CINZA },
    ],
    rotPesadas,
  );
  chartBarras(
    doc,
    14 + gW + 6,
    y,
    gW,
    gH,
    "Mortalidade diária (aves)",
    dias.map((d) => d.mort),
    labels,
    COR_BAD,
  );
  y += gH + 6;

  chartLinha(
    doc,
    14,
    y,
    gW,
    gH,
    "Mortalidade acumulada (aves)",
    [{ nome: "Acumulada", dados: dias.map((d) => d.mortAcum), cor: COR_BAD }],
    labels,
  );
  const nenhumaMedida = dias.every((d) => !d.racaoMedida);
  const todasMedidas = dias.length > 0 && dias.every((d) => d.racaoMedida);
  chartLinha(
    doc,
    14 + gW + 6,
    y,
    gW,
    gH,
    todasMedidas
      ? "Ração lançada (kg/dia)"
      : nenhumaMedida
        ? "Ração estimada (kg/dia)"
        : "Ração por dia (kg): lançada e estimada",
    [
      {
        nome: todasMedidas ? "Lançada" : nenhumaMedida ? "Estimada" : "Ração",
        dados: dias.map((d) => d.racaoKg),
        cor: [59, 130, 246],
      },
    ],
    labels,
  );
  y += gH + 6;

  chartLinha(
    doc,
    14,
    y,
    gW,
    gH,
    "Peso x referência (%)",
    [
      {
        nome: "Diferença",
        dados: pesadas.map((d) => ((d.pesoG as number) / Math.max(1, d.pesoRefG) - 1) * 100),
        cor: COR_WARN,
      },
    ],
    rotPesadas,
  );
  chartLinha(
    doc,
    14 + gW + 6,
    y,
    gW,
    gH,
    "Ganho diário (g/dia)",
    [
      { nome: "Real", dados: comGanho.map((d) => d.ganhoDiaG as number), cor: COR_OK },
      { nome: "Referência", dados: comGanho.map((d) => d.ganhoRefG ?? NaN), cor: CINZA },
    ],
    comGanho.map((d) => `D${d.idade}`),
  );
  y += gH + 6;

  // ============ Histórico diário ============
  doc.addPage();
  y = 46;
  y = secaoTitulo(doc, y, "Histórico diário completo");
  autoTable(doc, {
    startY: y,
    theme: "striped",
    styles: { fontSize: 7.5, cellPadding: 1.6 },
    headStyles: { fillColor: [BRAND.r, BRAND.g, BRAND.b], textColor: 255, fontSize: 7.5 },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    head: [
      [
        "Data",
        "Idade",
        "Mort.",
        "Mort. acum.",
        "Peso (g)",
        "Ganho/dia (g)",
        nenhumaMedida ? "Ração est. (kg)" : "Ração (kg)",
        "Observações",
      ],
    ],
    body: dias.map((d) => [
      fmtData(d.date),
      `D${d.idade}`,
      numBR(d.mort),
      numBR(d.mortAcum),
      d.pesoG !== null ? numBR(d.pesoG) : "—",
      d.ganhoDiaG !== null ? decBR(d.ganhoDiaG, 1) : "—",
      `${kgDia(d.racaoKg)}${!nenhumaMedida && !d.racaoMedida ? "*" : ""}`,
      d.obs ?? "",
    ]),
  });
  y = fimTabela(doc) + 4;
  if (dias.some((d) => !d.racaoMedida)) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(7.5);
    doc.setTextColor(MUTED.r, MUTED.g, MUTED.b);
    doc.text(
      semMedicoes
        ? "Ração estimada pela curva da linhagem: os lançamentos do dia não puderam ser carregados (sem conexão)."
        : nenhumaMedida
          ? "Ração estimada pela curva da linhagem: nenhum dia teve a ração lançada."
          : "* Ração estimada pela curva da linhagem nos dias sem lançamento.",
      14,
      y + 2,
    );
    y += 6;
  }

  // ============ Remuneração do Integrado ============
  y = ensurePage(doc, y + 4, rem.configurado ? 100 : 40);
  y = secaoTitulo(doc, y, "Remuneração do integrado");
  if (!rem.configurado) {
    y = aviso(
      doc,
      y,
      "Preço pago por ave e percentual do integrado não configurados para este lote. Preencha em Configurações & remuneração, na página do lote, para calcular sua parte.",
    );
  } else {
    const cwR = (w - 28 - 9) / 4;
    const remCards: Kpi[] = [
      ["Preço por ave (frigorífico)", brl(rem.precoAve), "Valor pago por cabeça"],
      [
        "Ganho total do frigorífico",
        brl(ganhoFrigorifico),
        `${numBR(avesEntregues)} aves × ${brl(rem.precoAve)}`,
      ],
      ["Sua parte", brl(receitaGranjeiro), `${decBR(rem.pctIntegrado, 1)}% do ganho`, COR_BRAND],
      [
        "Saldo após custos",
        brl(lucroLiquidoGranjeiro),
        `Após ${brl(custosOperacionais)} de custos`,
        lucroLiquidoGranjeiro >= 0 ? COR_OK : COR_BAD,
      ],
    ];
    remCards.forEach((k, i) => card(doc, 14 + i * (cwR + 3), y, cwR, ch, k[0], k[1], k[2], k[3]));
    y += ch + 6;

    autoTable(doc, {
      startY: y,
      theme: "grid",
      styles: { fontSize: 9, cellPadding: 2.5 },
      headStyles: { fillColor: [BRAND.r, BRAND.g, BRAND.b], textColor: 255 },
      columnStyles: { 0: { fontStyle: "bold", cellWidth: 90 }, 1: { halign: "right" } },
      head: [["Detalhamento financeiro", "Valor"]],
      body: [
        ["Aves entregues ao frigorífico", `${numBR(avesEntregues)} aves`],
        ["Preço pago por ave", brl(rem.precoAve)],
        ["(=) Ganho total do frigorífico", brl(ganhoFrigorifico)],
        [`(×) Percentual do integrado (${decBR(rem.pctIntegrado, 1)}%)`, brl(receitaGranjeiro)],
        ["(-) Energia elétrica", brl(rem.custoEnergia)],
        ["(-) Cama / maravalha", brl(rem.custoCama)],
        ["(-) Mão de obra", brl(rem.custoMaoObra)],
        ["(-) Outros custos", brl(rem.custoOutros)],
        ["(=) Saldo do granjeiro", brl(lucroLiquidoGranjeiro)],
        ["Receita por ave entregue", brl(receitaPorAve, 3)],
        ["Receita por kg vivo produzido", `${brl(receitaPorKg, 3)}/kg`],
        ["Saldo por ave", brl(lucroPorAve, 3)],
      ],
    });
    y = fimTabela(doc) + 8;
  }

  // ============ Recomendações ============
  y = ensurePage(doc, y, 120);
  y = secaoTitulo(
    doc,
    y,
    f.encerrado ? "Recomendações para a próxima granjada" : "Recomendações para este lote",
  );

  const recs: Array<{ area: string; prio: "Alta" | "Média" | "Baixa"; acao: string }> = [];
  if (f.idade > 0) {
    const excesso = f.mortPct - refMortPct;
    const base = `Mortalidade de ${decBR(f.mortPct, 2)}%`;
    const ref = `${decBR(refMortPct, 1)}% esperados no D${f.idade}`;
    if (excesso > 1.5)
      recs.push({
        area: "Mortalidade",
        prio: "Alta",
        acao: `${base} contra ${ref}. Revisar biosseguridade, qualidade do pintinho, primeira semana (aquecimento/água) e ventilação.`,
      });
    else if (excesso > 0.3)
      recs.push({
        area: "Mortalidade",
        prio: "Média",
        acao: `${base}, um pouco acima dos ${ref}. Foco na 1ª semana e no manejo de eliminados.`,
      });
    else
      recs.push({
        area: "Mortalidade",
        prio: "Baixa",
        acao: `${base}, dentro dos ${ref}. Manter o protocolo atual de biosseguridade.`,
      });
  }

  if (medido && ca !== null && a.ca.referencia > 0) {
    const excesso = (ca / a.ca.referencia - 1) * 100;
    const ref = `referência ${decBR(a.ca.referencia, 3)}`;
    if (excesso > 6)
      recs.push({
        area: "Conversão alimentar",
        prio: "Alta",
        acao: `CA ${decBR(ca, 3)}, ${decBR(excesso, 1)}% acima da ${ref}. Revisar desperdício, altura de comedouros, granulometria e temperatura do galpão.`,
      });
    else if (excesso > 2)
      recs.push({
        area: "Conversão alimentar",
        prio: "Média",
        acao: `CA ${decBR(ca, 3)} pode melhorar (${ref}). Ajustar densidade de comedouros e minimizar desperdício de ração.`,
      });
    else
      recs.push({
        area: "Conversão alimentar",
        prio: "Baixa",
        acao: `CA ${decBR(ca, 3)} dentro da ${ref}. Manter o manejo de ração.`,
      });
  } else {
    recs.push({
      area: "Conversão alimentar",
      prio: "Média",
      acao: "Lance a ração consumida todo dia (Lançamento rápido) para medir a CA real do lote e comparar com a referência.",
    });
  }

  if (f.pesoMedioG) {
    const d = f.pesoVsMetaPct;
    if (d < -7)
      recs.push({
        area: "Peso x referência",
        prio: "Alta",
        acao: `Peso ${decBR(Math.abs(d), 1)}% abaixo da curva ${LINHAGEM_LABEL[linhagem]}. Revisar programa de ração, temperatura e fase inicial (7 primeiros dias).`,
      });
    else if (d < -3)
      recs.push({
        area: "Peso x referência",
        prio: "Média",
        acao: `Peso ${decBR(Math.abs(d), 1)}% abaixo da referência. Verificar qualidade da pré-inicial e uniformidade de água e luz.`,
      });
    else
      recs.push({
        area: "Peso x referência",
        prio: "Baixa",
        acao: `Peso ${sinal(d)}${decBR(d, 1)}% em relação à referência. Bom desempenho.`,
      });
  } else {
    recs.push({
      area: "Peso x referência",
      prio: "Alta",
      acao: "Lote sem pesagem: pese uma amostra de 1% das aves (mínimo 50) para acompanhar o peso.",
    });
  }

  if (u) {
    const cv = u.cvPct !== null ? ` (CV ${decBR(u.cvPct, 1)}%)` : "";
    if (u.pct < 70)
      recs.push({
        area: "Uniformidade",
        prio: "Alta",
        acao: `Uniformidade de ${decBR(u.pct, 0)}%${cv}: lote desuniforme. Revisar densidade, distribuição de comedouros e bebedouros e nivelamento da cama.`,
      });
    else if (u.pct < 80)
      recs.push({
        area: "Uniformidade",
        prio: "Média",
        acao: `Uniformidade de ${decBR(u.pct, 0)}%${cv}. Reforçar a pesagem semanal em 3 pontos do galpão e conferir o espaço de comedouro por ave.`,
      });
    else
      recs.push({
        area: "Uniformidade",
        prio: "Baixa",
        acao: `Uniformidade de ${decBR(u.pct, 0)}%${cv}: lote uniforme. Manter a distribuição atual de equipamentos.`,
      });
  } else {
    recs.push({
      area: "Uniformidade",
      prio: "Média",
      acao: "Uniformidade não medida: pese ao menos 50 aves individualmente na Pesagem Pro para ver uniformidade e CV.",
    });
  }

  if (densidade !== null) {
    if (densidade > 14)
      recs.push({
        area: "Densidade",
        prio: "Alta",
        acao: `Densidade de ${decBR(densidade, 1)} aves/m², acima do ideal (12 a 14). Reavaliar o alojamento da próxima granjada.`,
      });
    else if (densidade < 10)
      recs.push({
        area: "Densidade",
        prio: "Baixa",
        acao: `Densidade de ${decBR(densidade, 1)} aves/m²: há espaço para aumentar o alojamento e diluir custos fixos.`,
      });
  } else {
    recs.push({
      area: "Densidade",
      prio: "Média",
      acao: "Cadastre a área útil do galpão (m²) para calcular densidade e produção por m².",
    });
  }

  if (iep !== null) {
    const nome = a.iep.projetado ? "IEP projetado" : "IEP";
    if (iep < 280)
      recs.push({
        area: "IEP",
        prio: "Alta",
        acao: `${nome} ${numBR(iep)}, abaixo do padrão comercial (320 ou mais). Priorizar melhorias em CA, peso e viabilidade.`,
      });
    else if (iep < 320)
      recs.push({
        area: "IEP",
        prio: "Média",
        acao: `${nome} ${numBR(iep)} pode chegar a 320 ou mais. Pequenas melhorias em CA e uniformidade dão o salto.`,
      });
    else
      recs.push({
        area: "IEP",
        prio: "Baixa",
        acao: `${nome} ${numBR(iep)}: excelente.`,
      });
  }

  recs.push({
    area: "Vazio sanitário",
    prio: "Média",
    acao: "Respeitar vazio sanitário mínimo de 10 a 15 dias com desinfecção completa (lavagem, cal, flambagem de bebedouros).",
  });
  recs.push({
    area: "Pré-alojamento",
    prio: "Média",
    acao: "Pré-aquecer o galpão 24 h antes: piso a 30–32 °C e água a 24–28 °C na chegada dos pintinhos.",
  });

  autoTable(doc, {
    startY: y,
    theme: "striped",
    styles: { fontSize: 8.5, cellPadding: 2.5, valign: "top" },
    headStyles: { fillColor: [BRAND.r, BRAND.g, BRAND.b], textColor: 255 },
    columnStyles: {
      0: { fontStyle: "bold", cellWidth: 38 },
      1: { cellWidth: 20, halign: "center" },
      2: { cellWidth: "auto" },
    },
    head: [["Área", "Prioridade", "Ação recomendada"]],
    body: recs.map((r) => [r.area, r.prio, r.acao]),
    didParseCell: (data) => {
      if (data.column.index === 1 && data.section === "body") {
        const v = String(data.cell.raw);
        if (v === "Alta") data.cell.styles.textColor = [BAD.r, BAD.g, BAD.b];
        else if (v === "Média") data.cell.styles.textColor = [WARN.r, WARN.g, WARN.b];
        else data.cell.styles.textColor = [OK.r, OK.g, OK.b];
        data.cell.styles.fontStyle = "bold";
      }
    },
  });

  // ============ Estatísticas ============
  y = fimTabela(doc) + 8;
  y = ensurePage(doc, y, 90);
  y = secaoTitulo(doc, y, f.encerrado ? "Estatísticas finais" : "Estatísticas até hoje");
  autoTable(doc, {
    startY: y,
    theme: "grid",
    styles: { fontSize: 9, cellPadding: 2.5 },
    headStyles: { fillColor: [BRAND.r, BRAND.g, BRAND.b], textColor: 255 },
    columnStyles: { 0: { fontStyle: "bold", cellWidth: 70 } },
    head: [["Indicador", "Valor"]],
    body: [
      ["Aves alojadas", numBR(f.inicial)],
      [f.encerrado ? "Aves no fechamento" : "Aves vivas hoje", numBR(f.vivas)],
      [
        f.encerrado ? "Peso vivo total" : "Peso vivo hoje (projetado)",
        `${numBR(Math.round(f.pesoVivoKg))} kg (${decBR(f.pesoVivoKg / 1000, 2)} t)`,
      ],
      [
        f.encerrado ? "Peso médio final" : "Última pesagem",
        f.pesoMedioG
          ? `${numBR(f.pesoMedioG)} g${ultPesada ? ` (D${ultPesada.idade})` : ""}`
          : "Sem pesagem",
      ],
      ["Mortalidade total", `${numBR(f.baixas)} aves (${decBR(f.mortPct, 2)}%)`],
      ["Viabilidade", `${decBR(f.viabilidade, 2)}%`],
      [
        medido ? "Conversão alimentar" : "Conversão alimentar (estimada)",
        ca !== null ? decBR(ca, 3) : "—",
      ],
      [
        medido ? "Ração consumida (lançada)" : "Ração consumida (estimada)",
        `${numBR(Math.round(consumoTotalKg))} kg`,
      ],
      [
        "Produção por m²",
        producaoPorM2 ? `${decBR(producaoPorM2, 2)} kg/m²` : "Área não informada",
      ],
      ["Produção por ave alojada", `${decBR(producaoPorAve, 3)} kg/ave`],
      [
        a.iep.projetado ? "IEP projetado no abate" : "Índice de Eficiência Produtiva (IEP)",
        iep !== null ? numBR(iep) : "—",
      ],
      ["GPD médio", a.gpdMedioG !== null ? `${decBR(a.gpdMedioG, 1)} g/dia` : "—"],
      ...(rem.configurado
        ? [
            [
              "Sua parte (integrado)",
              `${brl(receitaGranjeiro)} (${decBR(rem.pctIntegrado, 1)}% de ${brl(ganhoFrigorifico)})`,
            ],
            ["Saldo após custos", `${brl(lucroLiquidoGranjeiro)} (${brl(lucroPorAve, 3)} por ave)`],
          ]
        : []),
      [
        "Avaliação geral",
        a.nota.estrelas ? `${a.nota.rotulo} (${a.nota.estrelas} de 5)` : a.nota.rotulo,
      ],
    ],
  });

  footer(doc);
  savePdf(doc, `relatorio-lote-${lote.numero}.pdf`, {
    titulo: `Relatório Técnico do Lote ${lote.numero}`,
    modulo: "Granja",
    ref: `Lote ${lote.numero}`,
  });
}

export function gerarRelatorioEnergia(medidores: Medidor[]) {
  const doc = protegerTextoPdf(new jsPDF());
  header(doc, "Relatório de Consumo de Energia");

  let y = 58;
  for (const m of medidores) {
    autoTable(doc, {
      startY: y,
      theme: "grid",
      headStyles: { fillColor: [BRAND.r, BRAND.g, BRAND.b] },
      head: [[`${m.nome}`, `Inst. ${m.codigoInstalacao} · Rel. ${m.codigoRelogio}`]],
      body: [],
    });
    const sorted = [...m.leituras].sort((a, b) => a.data.localeCompare(b.data));
    const rows = sorted.map((l, i) => {
      const prev = i > 0 ? sorted[i - 1].valor : null;
      const consumo = prev !== null ? l.valor - prev : null;
      return [
        fmtData(l.data),
        l.valor.toLocaleString("pt-BR") + " kWh",
        consumo !== null ? consumo.toLocaleString("pt-BR") + " kWh" : "—",
      ];
    });
    autoTable(doc, {
      startY: (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY,
      theme: "striped",
      head: [["Data", "Leitura", "Consumo"]],
      body: rows.length ? rows : [["—", "Sem leituras", "—"]],
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
    if (y > 250) {
      doc.addPage();
      y = 20;
    }
  }

  footer(doc);
  savePdf(doc, `relatorio-energia-${hojeISO()}.pdf`, {
    titulo: "Consumo de Energia",
    modulo: "Energia",
  });
}

export function gerarRelatorioGeral(lotes: Lote[], medidores: Medidor[], animais: Animal[]) {
  const doc = protegerTextoPdf(new jsPDF());
  header(doc, "Relatório Geral da Propriedade", fmtData(new Date()));

  const lotesAtivos = lotes.filter((l) => !l.encerrado);
  const totalAves = lotesAtivos.reduce(
    (s, l) => s + l.quantidadeInicial - l.entries.reduce((a, e) => a + e.mortalidade, 0),
    0,
  );
  const ativos = animais.filter((a) => a.status === "ativo");

  autoTable(doc, {
    startY: 62,
    theme: "grid",
    headStyles: { fillColor: [BRAND.r, BRAND.g, BRAND.b] },
    head: [["Resumo", "Valor"]],
    body: [
      ["Lotes ativos", lotesAtivos.length.toString()],
      ["Aves vivas (total)", totalAves.toLocaleString("pt-BR")],
      ["Cabeças de gado ativas", ativos.length.toString()],
      ["Medidores cadastrados", medidores.length.toString()],
    ],
  });

  footer(doc);
  savePdf(doc, `relatorio-geral-${hojeISO()}.pdf`, {
    titulo: "Relatório Geral da Propriedade",
    modulo: "Geral",
  });
}

function ultimoPeso(a: Animal) {
  return [...a.pesagens].sort((x, y) => y.data.localeCompare(x.data))[0]?.pesoKg;
}

export function gerarRelatorioRebanho(animais: Animal[]) {
  const doc = protegerTextoPdf(new jsPDF());
  const ativos = animais.filter((a) => a.status === "ativo");
  header(doc, "Relatório do Rebanho", `${ativos.length} cabeças ativas`);

  autoTable(doc, {
    startY: 62,
    theme: "striped",
    headStyles: { fillColor: [BRAND.r, BRAND.g, BRAND.b] },
    head: [["Brinco", "Sexo", "Categoria", "Raça", "Peso (kg)", "Status"]],
    body: animais.map((a) => [
      a.brinco,
      a.sexo === "macho" ? "M" : "F",
      a.categoria ?? "—",
      a.raca ?? "—",
      ultimoPeso(a)?.toLocaleString("pt-BR") ?? "—",
      a.status,
    ]),
  });

  footer(doc);
  savePdf(doc, `relatorio-rebanho-${hojeISO()}.pdf`, {
    titulo: "Relatório do Rebanho",
    modulo: "Gado",
  });
}

export function gerarRelatorioAnimal(a: Animal) {
  const doc = protegerTextoPdf(new jsPDF());
  header(doc, `Animal ${a.brinco}`, `${a.sexo} · ${a.categoria ?? ""} · ${a.raca ?? ""}`);

  autoTable(doc, {
    startY: 62,
    theme: "grid",
    headStyles: { fillColor: [BRAND.r, BRAND.g, BRAND.b] },
    head: [["Indicador", "Valor"]],
    body: [
      ["Brinco", a.brinco],
      ["Nome", a.nome ?? "—"],
      ["Nascimento", a.nascimento ? fmtData(a.nascimento) : "—"],
      ["Entrada", fmtData(a.dataEntrada)],
      ["Origem", a.origem ?? "—"],
      ["Status", a.status],
      ["Peso atual", ultimoPeso(a) ? `${ultimoPeso(a)} kg` : "—"],
    ],
  });

  if (a.pesagens.length) {
    autoTable(doc, {
      startY: (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8,
      theme: "striped",
      headStyles: { fillColor: [BRAND.r, BRAND.g, BRAND.b] },
      head: [["Data", "Peso (kg)", "Obs"]],
      body: [...a.pesagens]
        .sort((x, y) => x.data.localeCompare(y.data))
        .map((p) => [fmtData(p.data), p.pesoKg, p.observacoes ?? ""]),
    });
  }

  if (a.sanidade.length) {
    autoTable(doc, {
      startY: (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8,
      theme: "striped",
      headStyles: { fillColor: [BRAND.r, BRAND.g, BRAND.b] },
      head: [["Data", "Tipo", "Produto", "Dose", "Próx."]],
      body: a.sanidade.map((s) => [
        fmtData(s.data),
        s.tipo,
        s.produto,
        s.dose ?? "",
        s.proximaData ? fmtData(s.proximaData) : "—",
      ]),
    });
  }

  footer(doc);
  savePdf(doc, `animal-${a.brinco}.pdf`, {
    titulo: `Animal ${a.brinco}`,
    modulo: "Gado",
    ref: `Brinco ${a.brinco}`,
  });
}

export async function gerarRelatorioDiario(entries: DiarioEntry[], titulo = "Diário de Campo") {
  const doc = protegerTextoPdf(new jsPDF());
  header(doc, titulo, qtd(entries.length, "registro", "registros"));
  let y = 58;

  for (const e of entries.slice().sort((a, b) => b.data.localeCompare(a.data))) {
    if (y > 240) {
      doc.addPage();
      y = 20;
    }
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(40);
    doc.text(`${fmtData(e.data)} — ${e.titulo}`, 14, y);
    y += 6;
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(110);
    const meta = [
      `Categoria: ${e.categoria}`,
      e.clima?.condicao ? `Clima: ${e.clima.condicao}` : null,
      e.clima?.temperatura !== undefined ? `${e.clima.temperatura}°C` : null,
      e.clima?.chuvaMm ? `Chuva: ${e.clima.chuvaMm}mm` : null,
      e.gps ? `GPS: ${e.gps.lat.toFixed(4)}, ${e.gps.lon.toFixed(4)}` : null,
    ]
      .filter(Boolean)
      .join(" · ");
    doc.text(meta, 14, y);
    y += 5;

    doc.setTextColor(40);
    doc.setFontSize(10);
    const lines = doc.splitTextToSize(e.texto || "", 180);
    doc.text(lines, 14, y);
    y += lines.length * 5 + 4;

    // fotos
    let x = 14;
    for (const f of e.fotos.slice(0, 4)) {
      try {
        if (y > 230) {
          doc.addPage();
          y = 20;
          x = 14;
        }
        doc.addImage(f.dataUrl, "JPEG", x, y, 42, 32, undefined, "FAST");
        x += 46;
        if (x > 160) {
          x = 14;
          y += 36;
        }
      } catch {
        /* falha de armazenamento/leitura ignorada de propósito: a tela segue sem esse dado */
      }
    }
    y += 40;
    doc.setDrawColor(220);
    doc.line(14, y - 4, 196, y - 4);
  }

  footer(doc);
  savePdf(doc, `diario-${hojeISO()}.pdf`, { titulo, modulo: "Diário" });
}

export function gerarLivroCaixa(lancamentos: Lancamento[], periodoLabel: string) {
  const doc = protegerTextoPdf(new jsPDF());
  header(doc, "Livro Caixa do Produtor", periodoLabel);

  const sorted = [...lancamentos].sort((a, b) => a.data.localeCompare(b.data));
  let saldo = 0;
  const rows = sorted.map((l) => {
    const e = l.tipo === "receita" ? l.valor : 0;
    const s = l.tipo === "despesa" ? l.valor : 0;
    saldo += e - s;
    return [
      fmtData(l.data),
      l.descricao + (l.categoria ? ` (${l.categoria})` : ""),
      l.modulo ?? "—",
      e ? e.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : "—",
      s ? s.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : "—",
      saldo.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }),
    ];
  });

  const totReceita = sorted.filter((l) => l.tipo === "receita").reduce((a, b) => a + b.valor, 0);
  const totDespesa = sorted.filter((l) => l.tipo === "despesa").reduce((a, b) => a + b.valor, 0);

  autoTable(doc, {
    startY: 62,
    theme: "grid",
    headStyles: { fillColor: [BRAND.r, BRAND.g, BRAND.b] },
    head: [["Resumo", "Valor"]],
    body: [
      [
        "Total de receitas",
        totReceita.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }),
      ],
      [
        "Total de despesas",
        totDespesa.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }),
      ],
      [
        "Resultado do período",
        (totReceita - totDespesa).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }),
      ],
      ["Lançamentos", sorted.length.toString()],
    ],
  });

  autoTable(doc, {
    startY: (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8,
    theme: "striped",
    headStyles: { fillColor: [BRAND.r, BRAND.g, BRAND.b] },
    head: [["Data", "Histórico", "Módulo", "Entrada", "Saída", "Saldo"]],
    body: rows.length ? rows : [["—", "Sem lançamentos", "—", "—", "—", "—"]],
    styles: { fontSize: 8 },
  });

  footer(doc);
  savePdf(doc, `livro-caixa-${periodoLabel.replace(/\s+/g, "-").toLowerCase()}.pdf`, {
    titulo: `Livro Caixa — ${periodoLabel}`,
    modulo: "Financeiro",
    ref: periodoLabel,
  });
}

export function gerarFechamentoPDF(lote: Lote, f: FechamentoLote, fases: FaseCalculada[]) {
  const doc = protegerTextoPdf(new jsPDF());
  // Mesma base do fechamento: ração consumida no encerrado, a do ciclo todo no em andamento.
  const racaoCustoKg = f.encerrado ? f.racaoConsumidaKg : f.racaoTotalKg;
  const fmt = (v: number) =>
    v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 2 });
  header(
    doc,
    `Fechamento — Lote ${lote.numero}`,
    `${f.encerrado ? "Lote encerrado" : `D${f.idade}/${f.diasPrevistos}`} · ${lote.integradora || "—"}`,
  );

  autoTable(doc, {
    startY: 62,
    theme: "grid",
    headStyles: { fillColor: [BRAND.r, BRAND.g, BRAND.b] },
    head: [["Indicador zootécnico", "Valor"]],
    body: [
      ["Aves alojadas", f.inicial.toLocaleString("pt-BR")],
      ["Aves vivas", f.vivas.toLocaleString("pt-BR")],
      ["Baixas (mort. + elim.)", `${f.baixas.toLocaleString("pt-BR")} (${decBR(f.mortPct, 2)}%)`],
      ["Viabilidade", `${decBR(f.viabilidade, 2)}%`],
      [
        "Peso médio",
        f.pesoMedioG
          ? `${numBR(f.pesoMedioG)} g (ref. ${numBR(Math.round(f.pesoMetaG))} g · ${sinal(f.pesoVsMetaPct)}${decBR(f.pesoVsMetaPct, 1)}%)`
          : "Sem pesagem",
      ],
      [
        f.encerrado ? "Peso vivo total" : "Peso vivo hoje (projetado)",
        `${numBR(Math.round(f.pesoVivoKg))} kg`,
      ],
      ...(f.encerrado
        ? []
        : [["Peso vivo previsto no abate", `${numBR(Math.round(f.pesoVivoFinalKg))} kg`]]),
      ["CA de referência (linhagem)", decBR(f.caEstimado, 3)],
      [
        "Ração consumida (estimada)",
        `${f.racaoConsumidaKg.toLocaleString("pt-BR", { maximumFractionDigits: 0 })} kg`,
      ],
      [
        "Ração total prevista",
        `${f.racaoTotalKg.toLocaleString("pt-BR", { maximumFractionDigits: 0 })} kg`,
      ],
    ],
  });

  autoTable(doc, {
    startY: (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8,
    theme: "grid",
    headStyles: { fillColor: [BRAND.r, BRAND.g, BRAND.b] },
    head: [["Fechamento financeiro", "Valor"]],
    body: [
      [
        "Preço do kg vivo",
        f.precoKgVivo === PRECOS_LOTE_PADRAO.precoKgVivo
          ? `${fmt(f.precoKgVivo)} (valor de exemplo do app)`
          : fmt(f.precoKgVivo),
      ],
      [f.encerrado ? "Receita estimada" : "Receita prevista no abate", fmt(f.receitaEstimada)],
      [
        `Custo pintinhos (${fmt(f.inicial > 0 ? f.custoPintinhos / f.inicial : 0)} cada)`,
        fmt(f.custoPintinhos),
      ],
      [
        `Custo ração (${f.encerrado ? "consumida" : "ciclo completo"}, ${fmt(racaoCustoKg > 0 ? f.custoRacao / racaoCustoKg : 0)}/kg)`,
        fmt(f.custoRacao),
      ],
      ["Outros custos", fmt(f.custoOutros)],
      ["Custo total", fmt(f.custoTotal)],
      [f.lucroLiquido >= 0 ? "Lucro líquido" : "Prejuízo", fmt(f.lucroLiquido)],
      ["Margem", `${decBR(f.margemPct, 2)}%`],
      ["Lucro por ave viva", fmt(f.lucroPorAve)],
    ],
  });

  autoTable(doc, {
    startY: (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8,
    theme: "striped",
    headStyles: { fillColor: [BRAND.r, BRAND.g, BRAND.b] },
    head: [["Programa de ração (modelo do silo)", "Período", "Ração estimada"]],
    body: fases.map((fa) => [
      fa.nome,
      `D${fa.inicioDia}–D${fa.fimDia}`,
      `${numBR(Math.round(fa.kgTotal))} kg`,
    ]),
  });

  footer(doc);
  savePdf(doc, `fechamento-lote-${lote.numero}.pdf`, {
    titulo: `Fechamento do Lote ${lote.numero}`,
    modulo: "Granja",
    ref: `Lote ${lote.numero}`,
  });
}

export function gerarComparativoLotesPDF(dados: FechamentoLote[]) {
  const doc = protegerTextoPdf(new jsPDF({ orientation: "landscape" }));
  const fmt = (v: number) =>
    v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
  header(doc, "Comparativo de Lotes", qtd(dados.length, "lote", "lotes"));

  const totReceita = dados.reduce((s, d) => s + d.receitaEstimada, 0);
  const totCusto = dados.reduce((s, d) => s + d.custoTotal, 0);
  autoTable(doc, {
    startY: 62,
    theme: "grid",
    headStyles: { fillColor: [BRAND.r, BRAND.g, BRAND.b] },
    head: [["Resumo", "Valor"]],
    body: [
      ["Receita total estimada", fmt(totReceita)],
      ["Custo total", fmt(totCusto)],
      ["Resultado", fmt(totReceita - totCusto)],
    ],
  });
  if (dados.some((d) => !d.encerrado)) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8);
    doc.setTextColor(MUTED.r, MUTED.g, MUTED.b);
    doc.text(
      "Lotes em andamento entram com receita e custo previstos para o abate.",
      14,
      fimTabela(doc) + 5,
    );
  }

  autoTable(doc, {
    startY: fimTabela(doc) + 10,
    theme: "striped",
    headStyles: { fillColor: [BRAND.r, BRAND.g, BRAND.b] },
    head: [
      [
        "Lote",
        "Status",
        "Aves",
        "Mort.",
        "Viab.",
        "Peso",
        "CA ref.",
        "Receita",
        "Custo",
        "Lucro",
        "R$/ave",
      ],
    ],
    body: dados.map((d) => [
      d.numero,
      d.encerrado ? "Encerrado" : `D${d.idade}/${d.diasPrevistos}`,
      d.vivas.toLocaleString("pt-BR"),
      `${decBR(d.mortPct, 2)}%`,
      `${decBR(d.viabilidade, 2)}%`,
      d.pesoMedioG ? `${numBR(d.pesoMedioG)} g` : "—",
      decBR(d.caEstimado, 2),
      fmt(d.receitaEstimada),
      fmt(d.custoTotal),
      fmt(d.lucroLiquido),
      brl(d.lucroPorAve),
    ]),
    styles: { fontSize: 8 },
  });

  footer(doc);
  savePdf(doc, `comparativo-lotes-${hojeISO()}.pdf`, {
    titulo: "Comparativo de Lotes",
    modulo: "Granja",
  });
}
