export type BucketFotos = {
  list: (
    path: string,
    options: { limit: number },
  ) => Promise<{ data: { name: string }[] | null; error: unknown | null }>;
  remove: (paths: string[]) => Promise<{ error: unknown | null }>;
};

/**
 * Remove todas as fotos antes de excluir a granja. Se a listagem ou qualquer remoção
 * falhar, interrompe a operação para não deixar arquivos públicos órfãos.
 */
export async function removerFotosDaGranja(bucket: BucketFotos, fazendaId: string) {
  let removidas = 0;
  for (let pagina = 0; pagina < 100; pagina++) {
    const { data, error } = await bucket.list(fazendaId, { limit: 1000 });
    if (error) throw new Error("Não foi possível listar as fotos da granja.");
    if (!data?.length) return removidas;

    const caminhos = data.map((arquivo) => `${fazendaId}/${arquivo.name}`);
    const { error: erroRemocao } = await bucket.remove(caminhos);
    if (erroRemocao) throw new Error("Não foi possível remover todas as fotos da granja.");
    removidas += caminhos.length;
  }
  throw new Error("A granja possui fotos demais para excluir em uma única operação.");
}
