-- Novas granjas recebem códigos aleatórios de alta entropia.
-- Os códigos existentes e as importações de granjas antigas não são alterados.
CREATE OR REPLACE FUNCTION public.criar_fazenda(p_nome text, p_codigo text)
RETURNS TABLE(id uuid, nome text, codigo_acesso text, latitude numeric, longitude numeric, cidade text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id uuid;
  v_nome text := btrim(coalesce(p_nome, ''));
  v_codigo text := upper(btrim(coalesce(p_codigo, '')));
BEGIN
  IF length(v_nome) < 2 OR length(v_nome) > 120 THEN
    RAISE EXCEPTION 'nome_invalido';
  END IF;

  -- 32 dígitos hexadecimais = 128 bits gerados por Web Crypto no aplicativo.
  -- Esta validação no banco impede que uma chamada RPC direta contorne a interface.
  IF v_codigo !~ '^[A-F0-9]{32}$' THEN
    RAISE EXCEPTION 'codigo_invalido: gere um novo código seguro no aplicativo';
  END IF;

  INSERT INTO public.fazendas(nome, codigo_acesso)
  VALUES (v_nome, v_codigo)
  RETURNING fazendas.id INTO v_id;

  RETURN QUERY
  SELECT f.id, f.nome, f.codigo_acesso, f.latitude, f.longitude, f.cidade
  FROM public.fazendas f
  WHERE f.id = v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.criar_fazenda(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.criar_fazenda(text, text) TO anon, authenticated;
