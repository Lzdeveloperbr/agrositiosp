-- Permite ao responsável que conhece o código atual invalidá-lo e gerar outro código forte.
-- Não altera os dados da granja nem os códigos das demais granjas.
CREATE OR REPLACE FUNCTION public.rotacionar_codigo_fazenda(
  p_codigo_atual text,
  p_novo_codigo text,
  p_confirmacao text
)
RETURNS TABLE(id uuid, nome text, codigo_acesso text, latitude numeric, longitude numeric, cidade text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_fazenda public.fazendas%ROWTYPE;
  v_novo_codigo text := upper(btrim(coalesce(p_novo_codigo, '')));
BEGIN
  SELECT *
  INTO v_fazenda
  FROM public.fazendas
  WHERE codigo_acesso = upper(btrim(coalesce(p_codigo_atual, '')))
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'granja_nao_encontrada';
  END IF;

  IF lower(btrim(coalesce(p_confirmacao, ''))) <> lower(btrim(v_fazenda.nome)) THEN
    RAISE EXCEPTION 'nome_nao_confere';
  END IF;

  IF v_novo_codigo !~ '^[A-F0-9]{32}$' THEN
    RAISE EXCEPTION 'codigo_invalido';
  END IF;

  IF v_novo_codigo = v_fazenda.codigo_acesso THEN
    RAISE EXCEPTION 'codigo_igual';
  END IF;

  UPDATE public.fazendas
  SET codigo_acesso = v_novo_codigo
  WHERE id = v_fazenda.id;

  RETURN QUERY
  SELECT f.id, f.nome, f.codigo_acesso, f.latitude, f.longitude, f.cidade
  FROM public.fazendas f
  WHERE f.id = v_fazenda.id;
END;
$$;

REVOKE ALL ON FUNCTION public.rotacionar_codigo_fazenda(text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.rotacionar_codigo_fazenda(text, text, text) TO anon, authenticated;
