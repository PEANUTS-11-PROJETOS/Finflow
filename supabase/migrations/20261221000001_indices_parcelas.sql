-- FinFlow — Índices para a Carteira (pauta do dia) e para as parcelas de um empréstimo
-- O Postgres não cria índice sozinho para chaves estrangeiras.

CREATE INDEX IF NOT EXISTS parcelas_credor_vencimento_idx
  ON public.parcelas (credor_id, vencimento);

CREATE INDEX IF NOT EXISTS parcelas_emprestimo_idx
  ON public.parcelas (emprestimo_id);
