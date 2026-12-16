-- FinFlow — Aprovação, bloqueio e prazo valem também no banco
--
-- Antes só o layout do app barrava contas pendentes, bloqueadas ou vencidas;
-- pela REST API elas continuavam lendo e gravando os próprios dados.
--
--   pendente ou bloqueada: não acessa nada
--   vencida:               lê, exporta e exclui; não cria nem altera
--   em dia:                acesso normal
--
-- As políticas são RESTRICTIVE: somam-se a "credor_proprio", que continua
-- limitando cada credor aos próprios dados. A tabela credores fica de fora,
-- porque o app precisa ler o estado da conta para mostrar a tela certa.

BEGIN;

-- Aprovada e não bloqueada
CREATE OR REPLACE FUNCTION public.conta_liberada()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.credores c
     WHERE c.id = auth.uid() AND c.ativo AND c.aprovado_em IS NOT NULL
  );
$$;

-- Liberada e dentro do prazo. Mesma regra de estadoConta() em src/lib/planos.ts:
-- se mudar os dias de teste lá, mude aqui também.
CREATE OR REPLACE FUNCTION public.conta_em_dia()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.credores c
     WHERE c.id = auth.uid() AND c.ativo AND c.aprovado_em IS NOT NULL
       AND CASE
             WHEN c.plano = 'ativo'
               THEN c.data_vencimento + TIME '12:00' >= now() AT TIME ZONE 'UTC'
             ELSE c.aprovado_em >= now() - INTERVAL '720 hours' -- 30 dias
           END
  );
$$;

REVOKE ALL ON FUNCTION public.conta_liberada(), public.conta_em_dia() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.conta_liberada(), public.conta_em_dia() TO authenticated, service_role;

DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['clientes', 'emprestimos', 'parcelas', 'documentos_clientes'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS "conta_ler" ON public.%I', t);
    EXECUTE format('DROP POLICY IF EXISTS "conta_excluir" ON public.%I', t);
    EXECUTE format('DROP POLICY IF EXISTS "conta_criar" ON public.%I', t);
    EXECUTE format('DROP POLICY IF EXISTS "conta_alterar" ON public.%I', t);

    EXECUTE format('CREATE POLICY "conta_ler" ON public.%I AS RESTRICTIVE FOR SELECT TO authenticated USING ((SELECT public.conta_liberada()))', t);
    EXECUTE format('CREATE POLICY "conta_excluir" ON public.%I AS RESTRICTIVE FOR DELETE TO authenticated USING ((SELECT public.conta_liberada()))', t);
    EXECUTE format('CREATE POLICY "conta_criar" ON public.%I AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK ((SELECT public.conta_em_dia()))', t);
    EXECUTE format('CREATE POLICY "conta_alterar" ON public.%I AS RESTRICTIVE FOR UPDATE TO authenticated USING ((SELECT public.conta_em_dia())) WITH CHECK ((SELECT public.conta_em_dia()))', t);
  END LOOP;
END $$;

-- Arquivos dos clientes: só afeta o bucket documentos-clientes
DROP POLICY IF EXISTS "finflow_conta_ler" ON storage.objects;
DROP POLICY IF EXISTS "finflow_conta_excluir" ON storage.objects;
DROP POLICY IF EXISTS "finflow_conta_criar" ON storage.objects;

CREATE POLICY "finflow_conta_ler" ON storage.objects AS RESTRICTIVE FOR SELECT TO authenticated
  USING (bucket_id <> 'documentos-clientes' OR (SELECT public.conta_liberada()));
CREATE POLICY "finflow_conta_excluir" ON storage.objects AS RESTRICTIVE FOR DELETE TO authenticated
  USING (bucket_id <> 'documentos-clientes' OR (SELECT public.conta_liberada()));
CREATE POLICY "finflow_conta_criar" ON storage.objects AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (bucket_id <> 'documentos-clientes' OR (SELECT public.conta_em_dia()));

COMMIT;
