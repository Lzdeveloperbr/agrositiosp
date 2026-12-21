// Motor de alertas inteligentes — analisa os dados da fazenda e devolve avisos priorizados.
import type { Lote, ItemEstoque, Lancamento, Tarefa, Animal } from "./types";
import { diffDias, fmtData, hojeISO, isoLocal } from "@/lib/data";
import { qtd } from "./numeros";

export type Severidade = "critico" | "atencao" | "info";

export type Alerta = {
  id: string;
  severidade: Severidade;
  titulo: string;
  detalhe: string;
  to: string;
  modulo: "granja" | "estoque" | "financeiro" | "gado" | "tarefas";
};

const hoje = () => hojeISO();
const dias = (a: string, b: string) => diffDias(b, a);
const brl = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

const ORDEM: Record<Severidade, number> = { critico: 0, atencao: 1, info: 2 };

export type DadosAlertas = {
  lotes: Lote[];
  estoque: ItemEstoque[];
  financeiro: Lancamento[];
  tarefas: Tarefa[];
  animais: Animal[];
};

export function gerarAlertas({
  lotes,
  estoque,
  financeiro,
  tarefas,
  animais,
}: DadosAlertas): Alerta[] {
  const out: Alerta[] = [];
  const hj = hoje();

  // ===== Granja: lote ativo =====
  const ativo = lotes.find((l) => !l.encerrado);
  // Alertas do lote ativo (baixas, peso, lançamentos, pesagem, abate e ração) vêm do piloto automático,
  // que usa os motores compartilhados e o silo; aqui ficam só os demais módulos, para não haver
  // dois alertas com limites diferentes na mesma tela.
  if (!ativo && lotes.length > 0) {
    out.push({
      id: "sem-lote",
      severidade: "info",
      modulo: "granja",
      to: "/granja",
      titulo: "Nenhum lote ativo",
      detalhe: "Cadastre o próximo lote para acompanhar o alojamento desde o dia 0.",
    });
  }

  // ===== Estoque geral =====
  estoque
    .filter((i) => i.minimo != null && i.quantidade <= (i.minimo ?? 0))
    .slice(0, 5)
    .forEach((i) =>
      out.push({
        id: `estoque-${i.id}`,
        severidade: i.quantidade <= 0 ? "critico" : "atencao",
        modulo: "estoque",
        to: "/estoque",
        titulo: `${i.nome} ${i.quantidade <= 0 ? "zerado" : "abaixo do mínimo"}`,
        detalhe: `${i.quantidade.toLocaleString("pt-BR")} ${i.unidade} em estoque (mínimo ${(i.minimo ?? 0).toLocaleString("pt-BR")} ${i.unidade}).`,
      }),
    );

  // ===== Financeiro =====
  const atrasadas = financeiro.filter(
    (l) => l.status !== "pago" && l.vencimento && l.vencimento < hj,
  );
  if (atrasadas.length) {
    const total = atrasadas.reduce((s, l) => s + (l.tipo === "despesa" ? l.valor : 0), 0);
    out.push({
      id: "contas-atrasadas",
      severidade: "critico",
      modulo: "financeiro",
      to: "/financeiro",
      titulo: qtd(atrasadas.length, "conta atrasada", "contas atrasadas"),
      detalhe: `${brl(total)} vencidos. Regularize para evitar juros.`,
    });
  }
  const em7 = isoLocal(new Date(Date.now() + 7 * 86400000));
  const aVencer = financeiro.filter(
    (l) => l.status !== "pago" && l.vencimento && l.vencimento >= hj && l.vencimento <= em7,
  );
  if (aVencer.length) {
    out.push({
      id: "contas-vencendo",
      severidade: "atencao",
      modulo: "financeiro",
      to: "/financeiro",
      titulo: `${qtd(aVencer.length, "conta vence", "contas vencem")} em 7 dias`,
      detalhe: `Total de ${brl(aVencer.reduce((s, l) => s + l.valor, 0))} programado.`,
    });
  }

  void animais;

  // ===== Tarefas =====
  const atrasadasT = tarefas.filter((t) => !t.concluida && t.vencimento && t.vencimento < hj);
  if (atrasadasT.length) {
    out.push({
      id: "tarefas-atrasadas",
      severidade: "atencao",
      modulo: "tarefas",
      to: "/tarefas",
      titulo: qtd(atrasadasT.length, "tarefa atrasada", "tarefas atrasadas"),
      detalhe: `Mais antiga: ${atrasadasT[0]!.titulo}.`,
    });
  }

  return out.sort((a, b) => ORDEM[a.severidade] - ORDEM[b.severidade]);
}
