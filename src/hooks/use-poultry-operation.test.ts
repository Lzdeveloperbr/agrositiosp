import { afterEach, describe, expect, it, vi } from "vitest";
import type { ClienteNuvem } from "@/lib/cloud/client";
import { esquecerLeituras, lerOperacao } from "./use-poultry-operation";

type Resposta = { data: unknown[] | null; error: unknown };

/** Cliente que responde cada tabela com a resposta dada e conta as leituras. */
function clienteFalso(respostas: Record<string, Resposta> = {}) {
  const tabelas: string[] = [];
  const client = {
    from(tabela: string) {
      tabelas.push(tabela);
      const r = Promise.resolve(respostas[tabela] ?? { data: [], error: null });
      const consulta = {
        select: () => consulta,
        eq: () => consulta,
        order: () => consulta,
        limit: () => consulta,
        then: r.then.bind(r),
      };
      return consulta;
    },
  };
  return { client: client as unknown as ClienteNuvem, tabelas };
}

afterEach(() => {
  esquecerLeituras();
  vi.restoreAllMocks();
});

describe("lerOperacao", () => {
  it("junta a leitura de dois painéis do mesmo lote", async () => {
    const { client, tabelas } = clienteFalso({
      entregas_racao: {
        data: [{ id: "e1", data: "2026-12-01", quantidade_kg: 8000 }],
        error: null,
      },
    });
    const a = lerOperacao(client, "faz", "lote-1");
    const b = lerOperacao(client, "faz", "lote-1");
    expect(b).toBe(a);
    expect(tabelas).toHaveLength(4);
    // Outro lote lê as próprias tabelas.
    const c = lerOperacao(client, "faz", "lote-2");
    expect(tabelas).toHaveLength(8);
    const linhas = await a;
    expect(linhas?.entregas).toHaveLength(1);
    expect(linhas?.config).toBeNull();
    await c;
  });

  it("depois que a leitura termina, a próxima busca dados novos", async () => {
    const { client, tabelas } = clienteFalso();
    await lerOperacao(client, "faz", "lote-1");
    await lerOperacao(client, "faz", "lote-1");
    expect(tabelas).toHaveLength(8);
  });

  it("um lançamento salvo não entra numa leitura que já tinha começado", async () => {
    const { client, tabelas } = clienteFalso();
    const antes = lerOperacao(client, "faz", "lote-1");
    esquecerLeituras();
    const depois = lerOperacao(client, "faz", "lote-1");
    expect(depois).not.toBe(antes);
    expect(tabelas).toHaveLength(8);
    await Promise.all([antes, depois]);
    // A leitura antiga, ao terminar, não apaga a nova que ainda está em andamento.
    const nova = lerOperacao(client, "faz", "lote-1");
    const junto = lerOperacao(client, "faz", "lote-1");
    expect(junto).toBe(nova);
    await nova;
  });

  it("um painel que acaba de abrir aproveita a leitura de poucos segundos atrás", async () => {
    const agora = vi.spyOn(Date, "now").mockReturnValue(1_000_000);
    const { client, tabelas } = clienteFalso();
    const feita = lerOperacao(client, "faz", "lote-1");
    await feita;
    agora.mockReturnValue(1_008_000);
    expect(lerOperacao(client, "faz", "lote-1", true)).toBe(feita);
    expect(tabelas).toHaveLength(4);
    // Releitura (sem aceitar recente) e leitura velha demais buscam de novo.
    await lerOperacao(client, "faz", "lote-1");
    expect(tabelas).toHaveLength(8);
    agora.mockReturnValue(1_030_000);
    await lerOperacao(client, "faz", "lote-1", true);
    expect(tabelas).toHaveLength(12);
  });

  it("depois de uma gravação nada é aproveitado", async () => {
    const { client, tabelas } = clienteFalso();
    await lerOperacao(client, "faz", "lote-1");
    esquecerLeituras();
    await lerOperacao(client, "faz", "lote-1", true);
    expect(tabelas).toHaveLength(8);
    // Uma leitura esquecida no meio do caminho também não vale como recente.
    const velha = lerOperacao(client, "faz", "lote-2");
    esquecerLeituras();
    await velha;
    await lerOperacao(client, "faz", "lote-2", true);
    expect(tabelas).toHaveLength(16);
  });

  it("uma leitura que falhou devolve nulo e a seguinte tenta de novo", async () => {
    const { client, tabelas } = clienteFalso({
      silo_pesagens: { data: null, error: { message: "sem sinal" } },
    });
    expect(await lerOperacao(client, "faz", "lote-1")).toBeNull();
    expect(await lerOperacao(client, "faz", "lote-1", true)).toBeNull();
    expect(tabelas).toHaveLength(8);
  });
});
