import { describe, expect, it } from "vitest";
import { diaNoMes, lembretesDoDia, proximosLembretes, type Lembrete } from "./lembretes";

const lembrete = (dia: number, extra: Partial<Lembrete> = {}): Lembrete => ({
  id: `l${dia}`,
  titulo: `Dia ${dia}`,
  dia,
  categoria: "outro",
  ativo: true,
  notificar: true,
  ...extra,
});

describe("lembretes mensais", () => {
  it("leva o fim do mês para o último dia dos meses curtos", () => {
    expect(diaNoMes(31, 2026, 3)).toBe(30); // abril
    expect(diaNoMes(30, 2026, 1)).toBe(28); // fevereiro
    expect(diaNoMes(30, 2028, 1)).toBe(29); // fevereiro bissexto
    expect(diaNoMes(14, 2026, 1)).toBe(14);
  });

  it("avisa no último dia de fevereiro o lembrete do dia 30", () => {
    const itens = [lembrete(30), lembrete(10), lembrete(31, { ativo: false })];
    expect(lembretesDoDia(itens, new Date(2026, 1, 28)).map((l) => l.dia)).toEqual([30]);
    expect(lembretesDoDia(itens, new Date(2026, 1, 27))).toEqual([]);
    expect(lembretesDoDia(itens, new Date(2026, 2, 30)).map((l) => l.dia)).toEqual([30]);
  });

  it("calcula os dias até a próxima data, virando o mês e o ano", () => {
    const itens = [lembrete(31), lembrete(5), lembrete(20)];
    const prox = proximosLembretes(itens, 30, new Date(2026, 3, 25)); // 25/04
    expect(prox.map((x) => [x.lembrete.dia, x.diasAte, x.data.getDate()])).toEqual([
      [31, 5, 30], // 30/04
      [5, 10, 5], // 05/05
      [20, 25, 20], // 20/05
    ]);
    const virada = proximosLembretes([lembrete(2)], 30, new Date(2026, 11, 30));
    expect(virada[0].diasAte).toBe(3);
    expect(virada[0].data.getFullYear()).toBe(2027);
  });
});
