-- Cobrança pelo Mercado Pago (app distribuído por APK, fora da Play Store).
-- Cartão: assinatura mensal que renova sozinha (preapproval). Pix/boleto: paga 1 mês por vez.
-- Continua só o servidor (service role) gravando; a granja apenas lê.
ALTER TABLE public.assinaturas DROP CONSTRAINT IF EXISTS assinaturas_origem_check;
ALTER TABLE public.assinaturas
  ADD CONSTRAINT assinaturas_origem_check
  CHECK (origem IN ('google_play', 'cortesia', 'mercado_pago'));

-- Teste grátis: vale uma vez por granja.
ALTER TABLE public.assinaturas ADD COLUMN IF NOT EXISTS teste_usado BOOLEAN NOT NULL DEFAULT false;

-- Pagamentos recebidos (histórico e proteção contra aviso repetido do Mercado Pago).
CREATE TABLE IF NOT EXISTS public.assinatura_pagamentos (
  id TEXT PRIMARY KEY,
  fazenda_id UUID NOT NULL REFERENCES public.fazendas(id) ON DELETE CASCADE,
  plano TEXT NOT NULL CHECK (plano IN ('essencial', 'profissional', 'premium')),
  valor NUMERIC(10, 2) NOT NULL,
  meio TEXT NOT NULL,
  pago_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  libera_ate TIMESTAMPTZ
);

ALTER TABLE public.assinatura_pagamentos ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS assinatura_pagamentos_select ON public.assinatura_pagamentos;
CREATE POLICY assinatura_pagamentos_select ON public.assinatura_pagamentos
  FOR SELECT USING (fazenda_id = public.current_fazenda_id());
CREATE INDEX IF NOT EXISTS assinatura_pagamentos_fazenda_idx
  ON public.assinatura_pagamentos (fazenda_id, pago_em DESC);
