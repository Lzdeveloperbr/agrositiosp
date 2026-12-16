-- Correções de isolamento por granja.
-- 1) Uploads no bucket público só podem ser feitos na pasta da granja indicada
--    pelo cabeçalho x-fazenda-codigo.
-- 2) Garante as quatro políticas RLS em todas as tabelas complementares,
--    mesmo quando uma instalação já possuía apenas parte delas.
--
-- O bucket continua público para leitura porque o aplicativo grava URLs públicas
-- nas fichas e relatórios. Esta migration não altera nem remove arquivos existentes.

-- Storage: remove a política histórica que permitia upload em qualquer pasta.
DROP POLICY IF EXISTS "fotos_public_insert" ON storage.objects;
DROP POLICY IF EXISTS "fotos_insert_own_fazenda" ON storage.objects;

CREATE POLICY "fotos_insert_own_fazenda"
ON storage.objects
FOR INSERT
TO anon, authenticated
WITH CHECK (
  bucket_id = 'fotos'
  AND (storage.foldername(name))[1] = public.current_fazenda_id()::text
);

-- RLS: recria cada operação individualmente. Não use uma verificação genérica
-- de "existe alguma policy", pois isso pode deixar operações sem proteção.
DO $$
DECLARE
  t text;
  tabelas text[] := ARRAY[
    'silo_config',
    'silo_pesagens',
    'lote_medicoes',
    'gdrive_config',
    'gdrive_arquivos'
  ];
BEGIN
  FOREACH t IN ARRAY tabelas LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format(
      'GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO anon, authenticated',
      t
    );
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);

    EXECUTE format('DROP POLICY IF EXISTS fazenda_select ON public.%I', t);
    EXECUTE format('DROP POLICY IF EXISTS fazenda_insert ON public.%I', t);
    EXECUTE format('DROP POLICY IF EXISTS fazenda_update ON public.%I', t);
    EXECUTE format('DROP POLICY IF EXISTS fazenda_delete ON public.%I', t);

    EXECUTE format(
      'CREATE POLICY fazenda_select ON public.%I FOR SELECT TO anon, authenticated USING (fazenda_id = public.current_fazenda_id())',
      t
    );
    EXECUTE format(
      'CREATE POLICY fazenda_insert ON public.%I FOR INSERT TO anon, authenticated WITH CHECK (fazenda_id = public.current_fazenda_id())',
      t
    );
    EXECUTE format(
      'CREATE POLICY fazenda_update ON public.%I FOR UPDATE TO anon, authenticated USING (fazenda_id = public.current_fazenda_id()) WITH CHECK (fazenda_id = public.current_fazenda_id())',
      t
    );
    EXECUTE format(
      'CREATE POLICY fazenda_delete ON public.%I FOR DELETE TO anon, authenticated USING (fazenda_id = public.current_fazenda_id())',
      t
    );
  END LOOP;
END $$;
