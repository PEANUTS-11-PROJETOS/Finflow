-- FinFlow — Restringe o que o próprio usuário pode alterar em credores
--
-- Antes: a política "credor_proprio" + grant UPDATE na tabela inteira deixavam
-- o usuário logado alterar QUALQUER coluna do próprio registro via REST API
-- (ex.: ativo, plano, data_vencimento, pagamento_confirmado), pulando a
-- aprovação do admin e o pagamento.
--
-- Agora: o usuário só lê o próprio registro e só altera colunas inofensivas.
-- Plano, aprovação e telegram_chat_id são gravados pelo servidor (service_role).
-- O registro é criado pelo trigger handle_new_user (SECURITY DEFINER), então
-- INSERT/DELETE diretos não são necessários.

revoke all on public.credores from anon;
revoke insert, update, delete on public.credores from authenticated;

grant select on public.credores to authenticated;
grant update (nome, telefone, whatsapp_notificacoes) on public.credores to authenticated;

grant select, insert, update, delete on public.credores to service_role;
