-- FinFlow — Aprovação de novos cadastros pelo admin
--
-- A migration 20260602000001 recriou handle_new_user sem ativo = FALSE, então
-- as contas novas passaram a entrar direto, sem aprovação.
--
-- aprovado_em: NULL = aguardando aprovação. Separa "pendente" de "bloqueado"
-- e é a data em que o teste de 30 dias começa a contar.

-- Contas que já existem contam como aprovadas na data do cadastro. Só roda
-- quando a coluna é criada: reexecutar este arquivo não aprova pendentes.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'credores' AND column_name = 'aprovado_em'
  ) THEN
    ALTER TABLE public.credores ADD COLUMN aprovado_em TIMESTAMPTZ;
    UPDATE public.credores SET aprovado_em = COALESCE(created_at, now());
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_termos_versao TEXT;
BEGIN
  v_termos_versao := NEW.raw_user_meta_data->>'termos_versao';

  INSERT INTO public.credores (
    id, nome, email, ativo, termos_versao, termos_aceitos_em
  )
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'nome', split_part(NEW.email, '@', 1)),
    NEW.email,
    FALSE,
    v_termos_versao,
    CASE WHEN v_termos_versao IS NOT NULL THEN now() ELSE NULL END
  );
  RETURN NEW;
END;
$$;
