-- Agendamento: o pg_cron dispara o workflow "tick" no GitHub Actions a cada 15 min via pg_net.
-- Isso é mais pontual que o cron do GitHub e mantém o projeto Supabase ativo.
-- Requer: segredo 'github_dispatch_token' no Vault (PAT fine-grained, só Actions: read/write no repo)
--         e app_config 'github' = {"repo": "dono/achados", "ref": "main"}.

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

create or replace function dispatch_workflow(p_workflow text, p_inputs jsonb default '{}') returns bigint
language plpgsql security definer set search_path = public, extensions as $$
declare v_token text; v_repo text; v_ref text;
begin
  select decrypted_secret into v_token from vault.decrypted_secrets where name = 'github_dispatch_token';
  select value ->> 'repo', coalesce(value ->> 'ref', 'main') into v_repo, v_ref from app_config where key = 'github';
  if v_token is null or v_repo is null then
    raise warning 'dispatch_workflow: github token/repo not configured';
    return null;
  end if;
  return net.http_post(
    url := format('https://api.github.com/repos/%s/actions/workflows/%s/dispatches', v_repo, p_workflow),
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || v_token,
      'Accept', 'application/vnd.github+json',
      'X-GitHub-Api-Version', '2022-11-28',
      'User-Agent', 'achados-pg-cron'),
    body := jsonb_build_object('ref', v_ref, 'inputs', p_inputs)
  );
end $$;
revoke all on function dispatch_workflow(text, jsonb) from public, anon, authenticated;

-- "Testar site": o PWA chama esta RPC; o banco grava o pedido e dispara o workflow site-test.
create or replace function request_site_test(p_url text, p_site_id uuid default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_hh uuid := current_household_id();
begin
  if v_hh is null then raise exception 'no household'; end if;
  if p_url !~* '^https?://' then raise exception 'invalid url'; end if;
  if (select count(*) from site_tests where household_id = v_hh and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'rate limited: max 10 tests/hour';
  end if;
  insert into site_tests(household_id, site_id, url, requested_by)
  values (v_hh, p_site_id, p_url, current_profile_id()) returning id into v_id;
  perform dispatch_workflow('site-test.yml', jsonb_build_object('site_test_id', v_id::text));
  return v_id;
end $$;
grant execute on function request_site_test(text, uuid) to authenticated;

-- Limpeza diária (mantém o banco bem abaixo dos 500 MB do plano grátis)
create or replace function cleanup_old_rows() returns void
language sql security definer set search_path = public as $$
  delete from source_runs where started_at < now() - interval '30 days';
  delete from ticks where started_at < now() - interval '90 days';
  delete from llm_usage where created_at < now() - interval '180 days';
  delete from seen_items where seen_at < now() - interval '120 days';
  delete from notifications where created_at < now() - interval '180 days' and feedback is null;
  delete from price_history ph where observed_at < now() - interval '400 days';
  -- ofertas antigas que nunca casaram com nada
  delete from offers o where last_seen_at < now() - interval '60 days'
    and not exists (select 1 from matches m where m.offer_id = o.id);
$$;
revoke all on function cleanup_old_rows() from public, anon, authenticated;

select cron.schedule('achados-tick', '*/15 * * * *', $$select public.dispatch_workflow('tick.yml', '{"trigger":"pg_cron"}'::jsonb)$$);
select cron.schedule('achados-cleanup', '17 6 * * *', $$select public.cleanup_old_rows()$$);
