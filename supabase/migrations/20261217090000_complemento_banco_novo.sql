-- Complemento para criar o banco do zero fora do Lovable (Supabase próprio).
-- Traz para as migrações do Supabase o que foi criado por outros caminhos (drizzle e
-- integrações antigas). Tudo idempotente: no banco que já tem essas tabelas, não muda nada.

-- Silo (antes em drizzle/migrations/0000)
CREATE TABLE IF NOT EXISTS public.silo_config (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fazenda_id uuid NOT NULL REFERENCES public.fazendas(id) ON DELETE CASCADE,
  lote_id text,
  capacidade_kg numeric NOT NULL DEFAULT 20000,
  capacidade_operacional_kg numeric,
  estoque_minimo_kg numeric NOT NULL DEFAULT 3000,
  margem_seguranca_kg numeric NOT NULL DEFAULT 1000,
  carga_padrao_kg numeric NOT NULL DEFAULT 8000,
  lead_time_horas numeric NOT NULL DEFAULT 24,
  erro_balanca_kg numeric NOT NULL DEFAULT 100,
  perda_pct numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.silo_pesagens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fazenda_id uuid NOT NULL REFERENCES public.fazendas(id) ON DELETE CASCADE,
  lote_id text,
  medido_em timestamptz NOT NULL DEFAULT now(),
  estoque_kg numeric NOT NULL,
  metodo text NOT NULL DEFAULT 'balanca',
  estimado_kg numeric,
  erro_kg numeric,
  observacoes text,
  autor text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_silo_pesagens_fazenda_data
  ON public.silo_pesagens (fazenda_id, medido_em DESC);

-- Lote: linhagem, sexo e galpão; medições diárias (antes em drizzle/migrations/0001)
ALTER TABLE public.lotes
  ADD COLUMN IF NOT EXISTS linhagem TEXT,
  ADD COLUMN IF NOT EXISTS sexo TEXT,
  ADD COLUMN IF NOT EXISTS galpao TEXT;

CREATE TABLE IF NOT EXISTS public.lote_medicoes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  fazenda_id UUID NOT NULL REFERENCES public.fazendas(id) ON DELETE CASCADE,
  lote_id UUID NOT NULL REFERENCES public.lotes(id) ON DELETE CASCADE,
  data DATE NOT NULL,
  registrado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  consumo_racao_kg NUMERIC,
  consumo_agua_l NUMERIC,
  temperatura_c NUMERIC,
  umidade_pct NUMERIC,
  ventilacao TEXT,
  cama TEXT,
  iluminacao_lux NUMERIC,
  horas_luz NUMERIC,
  uniformidade_pct NUMERIC,
  observacoes TEXT,
  autor TEXT,
  UNIQUE (lote_id, data)
);
CREATE INDEX IF NOT EXISTS lote_medicoes_fazenda_lote_data_idx
  ON public.lote_medicoes (fazenda_id, lote_id, data DESC);

-- Google Drive (integração antiga, mantida para o backup não falhar)
CREATE TABLE IF NOT EXISTS public.gdrive_config (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fazenda_id uuid NOT NULL REFERENCES public.fazendas(id) ON DELETE CASCADE,
  ativo boolean NOT NULL DEFAULT true,
  pasta_id text,
  pasta_nome text,
  pasta_caminho text,
  ultima_verificacao timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.gdrive_arquivos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fazenda_id uuid NOT NULL REFERENCES public.fazendas(id) ON DELETE CASCADE,
  item_id text NOT NULL,
  nome text NOT NULL,
  caminho text,
  mime text,
  tamanho bigint,
  versao text,
  modificado_em timestamptz,
  status text NOT NULL DEFAULT 'pendente',
  destino text,
  confianca numeric,
  registros integer NOT NULL DEFAULT 0,
  resumo text,
  erro text,
  processado_em timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Acesso pelo código da granja (RLS) nas tabelas acima.
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['silo_config', 'silo_pesagens', 'lote_medicoes', 'gdrive_config', 'gdrive_arquivos']
  LOOP
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO anon, authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = t) THEN
      EXECUTE format('CREATE POLICY fazenda_select ON public.%I FOR SELECT USING (fazenda_id = public.current_fazenda_id())', t);
      EXECUTE format('CREATE POLICY fazenda_insert ON public.%I FOR INSERT WITH CHECK (fazenda_id = public.current_fazenda_id())', t);
      EXECUTE format('CREATE POLICY fazenda_update ON public.%I FOR UPDATE USING (fazenda_id = public.current_fazenda_id()) WITH CHECK (fazenda_id = public.current_fazenda_id())', t);
      EXECUTE format('CREATE POLICY fazenda_delete ON public.%I FOR DELETE USING (fazenda_id = public.current_fazenda_id())', t);
    END IF;
  END LOOP;
END $$;

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['silo_config', 'gdrive_config', 'gdrive_arquivos']
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_trigger WHERE tgname = 'set_updated_at' AND tgrelid = format('public.%I', t)::regclass
    ) THEN
      EXECUTE format('CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at()', t);
    END IF;
  END LOOP;
END $$;
