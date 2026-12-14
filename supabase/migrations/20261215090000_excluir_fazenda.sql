-- Exclusão da granja pelo próprio app (exigência da Play Store para apps com cadastro).
-- Confere o código de acesso e o NOME da granja (confirmação digitada pelo usuário) e apaga,
-- numa única transação, os registros de todas as tabelas com fazenda_id e a própria granja.
-- Se qualquer parte falhar, nada é apagado.
CREATE OR REPLACE FUNCTION public.excluir_fazenda(p_codigo TEXT, p_confirmacao TEXT)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id UUID;
  v_nome TEXT;
  v_tabela TEXT;
  v_pendentes TEXT[];
  v_restantes TEXT[];
  v_passo INT := 0;
BEGIN
  SELECT id, nome INTO v_id, v_nome
  FROM public.fazendas
  WHERE codigo_acesso = upper(trim(p_codigo))
  LIMIT 1;

  IF v_id IS NULL THEN
    RAISE EXCEPTION 'granja_nao_encontrada';
  END IF;
  IF lower(trim(coalesce(p_confirmacao, ''))) <> lower(trim(v_nome)) THEN
    RAISE EXCEPTION 'confirmacao_invalida';
  END IF;

  SELECT array_agg(c.table_name::TEXT) INTO v_pendentes
  FROM information_schema.columns c
  JOIN information_schema.tables t ON t.table_schema = c.table_schema AND t.table_name = c.table_name
  WHERE c.table_schema = 'public' AND c.column_name = 'fazenda_id'
    AND t.table_type = 'BASE TABLE' AND c.table_name <> 'fazendas';

  -- Tabelas filhas (ex.: medições de um lote) precisam sair antes das mães:
  -- repete as que bateram em chave estrangeira até não sobrar nenhuma.
  WHILE v_pendentes IS NOT NULL AND array_length(v_pendentes, 1) > 0 LOOP
    v_passo := v_passo + 1;
    IF v_passo > 20 THEN
      RAISE EXCEPTION 'exclusao_bloqueada: %', array_to_string(v_pendentes, ', ');
    END IF;
    v_restantes := ARRAY[]::TEXT[];
    FOREACH v_tabela IN ARRAY v_pendentes LOOP
      BEGIN
        EXECUTE format('DELETE FROM public.%I WHERE fazenda_id = $1', v_tabela) USING v_id;
      EXCEPTION WHEN foreign_key_violation THEN
        v_restantes := v_restantes || v_tabela;
      END;
    END LOOP;
    v_pendentes := v_restantes;
  END LOOP;

  DELETE FROM public.fazendas WHERE id = v_id;
  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.excluir_fazenda(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.excluir_fazenda(TEXT, TEXT) TO anon, authenticated;
