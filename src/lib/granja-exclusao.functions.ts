import { createServerFn } from "@tanstack/react-start";
import { removerFotosDaGranja } from "@/lib/remover-fotos-granja";

export type ExcluirGranjaInput = { codigo: string; confirmacao: string };

/**
 * Exclui a granja e todos os dados (tabelas e fotos). A função do banco confere o código
 * e o NOME digitado e apaga tudo numa transação; depois o servidor remove as fotos.
 */
export const excluirGranja = createServerFn({ method: "POST" })
  .inputValidator((d: ExcluirGranjaInput) => {
    if (!d || typeof d.codigo !== "string" || !d.codigo.trim() || d.codigo.length > 80)
      throw new Error("Código da granja inválido.");
    if (typeof d.confirmacao !== "string" || !d.confirmacao.trim() || d.confirmacao.length > 200)
      throw new Error("Digite o nome da granja para confirmar.");
    return { codigo: d.codigo.trim().toUpperCase(), confirmacao: d.confirmacao.trim() };
  })
  .handler(async ({ data }) => {
    const { clienteDaGranja } = await import("@/lib/granja-acesso.server");
    const client = clienteDaGranja(data.codigo);

    // Valida código e nome antes de apagar qualquer dado ou foto.
    const { data: fazendas, error: erroFazenda } = await client.rpc("entrar_fazenda", {
      p_codigo: data.codigo,
    });
    const fazenda = fazendas?.[0];
    if (erroFazenda || !fazenda?.id) throw new Error("Granja não encontrada.");
    if (fazenda.nome.trim().toLowerCase() !== data.confirmacao.trim().toLowerCase())
      throw new Error("O nome digitado não confere com o nome da granja.");

    // O bucket é público: remove e confirma as fotos ANTES de apagar os dados.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let fotosRemovidas = 0;
    try {
      fotosRemovidas = await removerFotosDaGranja(supabaseAdmin.storage.from("fotos"), fazenda.id);
    } catch {
      throw new Error(
        "Não foi possível remover as fotos. A granja e os dados não foram excluídos; tente novamente.",
      );
    }

    const { data: id, error } = await client.rpc("excluir_fazenda", {
      p_codigo: data.codigo,
      p_confirmacao: data.confirmacao,
    });
    if (error || id !== fazenda.id) {
      throw new Error(
        "As fotos foram removidas, mas os dados da granja não foram excluídos. Tente novamente.",
      );
    }

    return { ok: true as const, fotosRemovidas };
  });
