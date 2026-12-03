-- Privilégios explícitos. Este projeto Supabase não concede grants automáticos às roles da API
-- em tabelas novas; sem isso o worker (service_role) e o PWA (authenticated) recebem "permission denied".
-- A RLS continua decidindo QUAIS linhas cada usuário vê; os grants só liberam o acesso à tabela.

grant usage on schema public to anon, authenticated, service_role;

-- worker: tudo
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- PWA logado: CRUD sujeito à RLS (tabelas sem policy para authenticated continuam fechadas)
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- anônimo: nada nas tabelas; só as RPCs liberadas explicitamente (ex.: pair_push_subscription)

-- objetos criados no futuro pelo dono das migrations recebem os mesmos grants
alter default privileges for role postgres in schema public grant all on tables to service_role;
alter default privileges for role postgres in schema public grant all on sequences to service_role;
alter default privileges for role postgres in schema public grant execute on functions to service_role;
alter default privileges for role postgres in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges for role postgres in schema public grant usage, select on sequences to authenticated;
-- funções novas não ficam executáveis por anon/authenticated sem grant explícito
alter default privileges for role postgres in schema public revoke execute on functions from public;
