import { describe, expect, it } from "vitest";
import { removerFotosDaGranja, type BucketFotos } from "@/lib/remover-fotos-granja";

describe("remoção de fotos da granja", () => {
  it("remove todas as páginas e só termina quando a pasta está vazia", async () => {
    const arquivos = new Set(["a.jpg", "b.jpg", "c.jpg"]);
    const bucket: BucketFotos = {
      list: async () => ({ data: [...arquivos].map((name) => ({ name })), error: null }),
      remove: async (paths) => {
        for (const path of paths) arquivos.delete(path.split("/").at(-1)!);
        return { error: null };
      },
    };

    await expect(removerFotosDaGranja(bucket, "fazenda-1")).resolves.toBe(3);
    expect(arquivos.size).toBe(0);
  });

  it("interrompe a exclusão quando a listagem falha", async () => {
    const bucket: BucketFotos = {
      list: async () => ({ data: null, error: new Error("storage indisponível") }),
      remove: async () => ({ error: null }),
    };
    await expect(removerFotosDaGranja(bucket, "fazenda-1")).rejects.toThrow(/listar as fotos/);
  });

  it("interrompe a exclusão quando a remoção falha", async () => {
    const bucket: BucketFotos = {
      list: async () => ({ data: [{ name: "a.jpg" }], error: null }),
      remove: async () => ({ error: new Error("permissão negada") }),
    };
    await expect(removerFotosDaGranja(bucket, "fazenda-1")).rejects.toThrow(
      /remover todas as fotos/,
    );
  });
});
