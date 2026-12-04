-- Inc. 7 (PWA): acesso à casa por código, passagem de sessão navegador → app instalado e dados do convite.

-- ================================================================ primeiro acesso por código
-- Além da lista de e-mails (app_config.allowed_emails), aceita um código de acesso cujo SHA-256 fica em
-- app_config.bootstrap_code_sha256 (configurado fora do repositório). Nenhum dado pessoal no código-fonte.
drop function if exists bootstrap_household(text);
create or replace function bootstrap_household(p_name text default null, p_code text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_profile uuid;
  v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_allowed jsonb;
  v_hash text;
  v_ok boolean := false;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select id into v_profile from profiles where user_id = auth.uid();
  if v_profile is not null then return v_profile; end if;

  select value into v_allowed from app_config where key = 'allowed_emails';
  if v_allowed is not null and exists (select 1 from jsonb_array_elements_text(v_allowed) e where lower(e) = v_email) then v_ok := true; end if;
  if not v_ok and p_code is not null then
    select value #>> '{}' into v_hash from app_config where key = 'bootstrap_code_sha256';
    v_ok := v_hash is not null and v_hash = encode(sha256(convert_to(upper(trim(p_code)), 'UTF8')), 'hex');
  end if;
  if not v_ok then raise exception 'not allowed' using hint = 'NOT_ALLOWED'; end if;

  select id into v_profile from profiles where user_id is null and role = 'admin' order by created_at limit 1 for update;
  if v_profile is null then raise exception 'household full' using hint = 'HOUSEHOLD_FULL'; end if;
  update profiles set user_id = auth.uid(), email = v_email, name = coalesce(nullif(trim(p_name), ''), name) where id = v_profile;
  -- convites pendentes para este perfil deixam de valer
  delete from invites where profile_id = v_profile and accepted_at is null;
  return v_profile;
end $$;

-- ================================================================ passagem de sessão (iPhone: Safari ≠ app instalado)
create table if not exists login_transfers (
  code_hash text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '10 minutes',
  used_at timestamptz
);
alter table login_transfers enable row level security; -- sem policies: só via funções
revoke all on login_transfers from anon, authenticated;
grant all on login_transfers to service_role;

-- Pessoa logada no navegador gera um código de 8 caracteres (sem 0/O/1/I/L), válido por 10 min e de uso único.
create or replace function create_login_transfer() returns text
language plpgsql security definer set search_path = public as $$
declare
  v_alpha constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_bytes bytea := uuid_send(gen_random_uuid()) || uuid_send(gen_random_uuid());
  v_code text := '';
  i int;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  delete from login_transfers where user_id = auth.uid() or expires_at < now() - interval '1 day';
  for i in 0..7 loop
    v_code := v_code || substr(v_alpha, 1 + (get_byte(v_bytes, i) % length(v_alpha)), 1);
  end loop;
  insert into login_transfers (code_hash, user_id) values (encode(sha256(convert_to(v_code, 'UTF8')), 'hex'), auth.uid());
  return v_code;
end $$;

-- Só o servidor (service_role) troca o código pelo usuário; a rota gera um link de acesso para o app.
create or replace function consume_login_transfer(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_user uuid; v_code text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
begin
  update login_transfers set used_at = now()
  where code_hash = encode(sha256(convert_to(v_code, 'UTF8')), 'hex') and used_at is null and expires_at > now()
  returning user_id into v_user;
  return v_user;
end $$;
revoke all on function create_login_transfer() from public, anon;
grant execute on function create_login_transfer() to authenticated;
revoke all on function consume_login_transfer(text) from public, anon, authenticated;
grant execute on function consume_login_transfer(text) to service_role;

-- ================================================================ convite: o que a tela de aceite mostra
create or replace function get_invite(p_code text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_inv invites; v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select * into v_inv from invites where code = p_code;
  if not found or v_inv.accepted_at is not null or v_inv.expires_at <= now() then
    return jsonb_build_object('valid', false);
  end if;
  return jsonb_build_object(
    'valid', true,
    'household_name', (select name from households where id = v_inv.household_id),
    'inviter_name', (select name from profiles where id = v_inv.created_by),
    'email_matches', v_inv.email is null or lower(v_inv.email) = v_email,
    'already_member', exists (select 1 from profiles where user_id = auth.uid())
  );
end $$;
revoke all on function get_invite(text) from public, anon;
grant execute on function get_invite(text) to authenticated;

revoke all on function bootstrap_household(text, text) from public, anon;
grant execute on function bootstrap_household(text, text) to authenticated;
grant all on all functions in schema public to service_role;

-- Realtime: novos achados e avisos chegam ao app aberto (a RLS filtra por pessoa/casa).
do $$ begin
  begin alter publication supabase_realtime add table notifications; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table matches; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table site_tests; exception when duplicate_object then null; end;
end $$;
