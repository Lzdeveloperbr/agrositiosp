import { describe, expect, it } from "vitest";
import { gerarCalendario, protocoloDoLote } from "./calendarioSanitario";

const dia = (cal: ReturnType<typeof gerarCalendario>, codigo: string) =>
  cal.find((c) => c.codigo === codigo);

describe("calendário sanitário", () => {
  it("mantém carência no D35 e jejum no D41 para abate aos 42 dias", () => {
    const p = protocoloDoLote(42);
    expect(p.find((i) => i.codigo === "carencia")?.dia).toBe(35);
    expect(p.find((i) => i.codigo === "jejum")?.dia).toBe(41);
    expect(protocoloDoLote(undefined).find((i) => i.codigo === "carencia")?.dia).toBe(35);
  });

  it("acompanha a previsão de abate do lote", () => {
    const cal = gerarCalendario({
      dataEntrada: "2026-01-01",
      aplicacoes: [],
      abateDias: 35,
      hoje: new Date(2026, 0, 30), // D29
    });
    expect(dia(cal, "carencia")).toMatchObject({ dia: 28, dataPrevista: "2026-01-29" });
    expect(dia(cal, "carencia")?.status).toBe("atraso");
    expect(dia(cal, "jejum")).toMatchObject({ dia: 34, status: "futuro" });
    // A lista continua em ordem de idade.
    expect(cal.map((c) => c.dia)).toEqual([...cal.map((c) => c.dia)].sort((a, b) => a - b));
  });

  it("um lote de 49 dias não acusa jejum atrasado no D45", () => {
    const cal = gerarCalendario({
      dataEntrada: "2026-01-01",
      aplicacoes: [],
      abateDias: 49,
      hoje: new Date(2026, 1, 15), // D45
    });
    expect(dia(cal, "jejum")).toMatchObject({ dia: 48, status: "futuro" });
    expect(dia(cal, "carencia")).toMatchObject({ dia: 42, status: "atraso" });
  });

  it("lote programado fica com tudo no futuro e aplicações feitas contam", () => {
    const cal = gerarCalendario({
      dataEntrada: "2026-02-10",
      aplicacoes: [{ codigo: "preparo", data: "2026-02-05", status: "feito" }],
      abateDias: 42,
      hoje: new Date(2026, 1, 6),
    });
    expect(cal[0].diaAtual).toBe(-4);
    expect(dia(cal, "preparo")?.status).toBe("feito");
    expect(cal.filter((c) => c.codigo !== "preparo").every((c) => c.status === "futuro")).toBe(
      true,
    );
  });
});
