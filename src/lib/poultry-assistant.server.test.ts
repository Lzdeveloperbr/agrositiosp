import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  exigirGranjaPorCodigo: vi.fn(),
  exigirProvedorIa: vi.fn(),
  getPoultryContext: vi.fn(),
}));

vi.mock("@/lib/granja-acesso.server", () => ({
  exigirGranjaPorCodigo: mocks.exigirGranjaPorCodigo,
}));
vi.mock("@/lib/ia.server", () => ({
  exigirProvedorIa: mocks.exigirProvedorIa,
  modeloIa: vi.fn(),
}));
vi.mock("@/lib/poultry-context.server", () => ({
  getPoultryContext: mocks.getPoultryContext,
}));
vi.mock("ai", () => ({
  streamText: vi.fn(),
  convertToModelMessages: vi.fn(),
}));
vi.mock("@ai-sdk/openai", () => ({ createOpenAI: vi.fn() }));
vi.mock("./ai/run-id", () => ({
  withLovableAiGatewayRunIdHeader: vi.fn(),
  createLovableAiGatewayRunIdFetch: vi.fn(),
}));

import { streamPoultry } from "@/lib/poultry-assistant.server";

describe("assistente de IA da granja", () => {
  beforeEach(() => vi.clearAllMocks());

  it("confere o código da granja antes de carregar dados ou chamar o provedor", async () => {
    mocks.exigirGranjaPorCodigo.mockRejectedValue(new Error("Código da granja inválido."));
    const signal = new AbortController().signal;

    await expect(
      streamPoultry({ codigo: "CODIGO-DA-GRANJA", messages: [] }, signal),
    ).rejects.toThrow("Código da granja inválido.");

    expect(mocks.exigirGranjaPorCodigo).toHaveBeenCalledWith("CODIGO-DA-GRANJA", signal);
    expect(mocks.getPoultryContext).not.toHaveBeenCalled();
    expect(mocks.exigirProvedorIa).not.toHaveBeenCalled();
  });
});
