-- Assinaturas do Aviário Pro (uma por granja).
-- A granja só LÊ a própria assinatura (RLS pelo código de acesso). Gravação apenas pelo
-- servidor (service role), depois de confirmar a compra na API do Google Play.
CREATE TABLE IF NOT EXISTS public.assinaturas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  fazenda_id UUID NOT NULL UNIQUE REFERENCES public.fazendas(id) ON DELETE CASCADE,
  plano TEXT NOT NULL CHECK (plano IN ('essencial', 'profissional', 'premium')),
  periodo TEXT CHECK (periodo IN ('mensal', 'anual')),
  status TEXT NOT NULL CHECK (status IN ('ativa', 'teste', 'carencia', 'suspensa', 'pausada', 'cancelada', 'expirada', 'pendente')),
  origem TEXT NOT NULL DEFAULT 'google_play' CHECK (origem IN ('google_play', 'cortesia')),
  produto_id TEXT,
  purchase_token TEXT UNIQUE,
  expira_em TIMESTAMPTZ,
  auto_renova BOOLEAN NOT NULL DEFAULT false,
  compra_teste BOOLEAN NOT NULL DEFAULT false,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.assinaturas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS assinatura_select ON public.assinaturas;
CREATE POLICY assinatura_select ON public.assinaturas
  FOR SELECT USING (fazenda_id = public.current_fazenda_id());
-- Sem políticas de INSERT/UPDATE/DELETE: o app não consegue alterar a própria assinatura.

CREATE INDEX IF NOT EXISTS assinaturas_purchase_token_idx ON public.assinaturas (purchase_token);
