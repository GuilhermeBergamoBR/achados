-- Contrato v2 (docs/CONTRACT.md §v2): o que o PWA do design precisa do banco.
-- Lacunas B1–B18 de docs/PLANO-WEB.md. Idempotente onde dá (if not exists / on conflict).

-- ================================================================ B1: categorias do design
-- Ícones passam a ser nomes do Lucide (a UI desenha), não emojis.
-- 1) ajusta a árvore global (modelo) para as 8 raízes e subcategorias do design
update categories set slug = 'passagens', name = 'Passagens' where household_id is null and slug = 'passagens-aereas';
update categories set slug = 'moveis', name = 'Móveis' where household_id is null and slug = 'moveis-decoracao';
update categories set slug = 'computadores', name = 'Computadores' where household_id is null and slug = 'informatica';
update categories set slug = 'acessorios', name = 'Acessórios' where household_id is null and slug = 'tv-audio';
update categories set slug = 'limpeza-organizacao', name = 'Limpeza e organização' where household_id is null and slug = 'cama-mesa-banho';

insert into categories (slug, name, icon, criteria_kind, sort) values
  ('moda', 'Moda', 'Shirt', 'common', 5),
  ('lazer', 'Lazer', 'Ticket', 'common', 6),
  ('saude', 'Saúde', 'HeartPulse', 'common', 7)
on conflict do nothing;

-- eletroportáteis some: monitoramentos dele vão para eletrodomésticos
update watches set subcategory_id = (select id from categories where household_id is null and slug = 'eletrodomesticos')
  where subcategory_id = (select id from categories where household_id is null and slug = 'eletroportateis');
delete from categories where household_id is null and slug = 'eletroportateis';

insert into categories (slug, name, icon, criteria_kind, sort, parent_id)
select v.slug, v.name, v.icon, v.kind, v.sort, p.id
from (values
  ('casa', 'decoracao', 'Decoração', 'House', 'common', 5),
  ('moda', 'roupas', 'Roupas', 'Shirt', 'common', 1),
  ('moda', 'calcados', 'Calçados', 'Shirt', 'common', 2),
  ('lazer', 'eventos', 'Eventos', 'Ticket', 'common', 1),
  ('lazer', 'livros', 'Livros', 'Ticket', 'common', 2),
  ('saude', 'cuidados-pessoais', 'Cuidados pessoais', 'HeartPulse', 'common', 1),
  ('outros', 'outros-itens', 'Outros', 'Shapes', 'common', 1)
) as v(parent_slug, slug, name, icon, kind, sort)
join categories p on p.slug = v.parent_slug and p.household_id is null and p.parent_id is null
on conflict do nothing;

-- nomes, ícones e ordem do design
update categories c set name = v.name, icon = v.icon, sort = v.sort
from (values
  ('casa', 'Casa', 'House', 1), ('viagens', 'Viagens', 'Plane', 2), ('comida', 'Comida', 'Utensils', 3),
  ('eletronicos', 'Eletrônicos', 'Laptop', 4), ('moda', 'Moda', 'Shirt', 5), ('lazer', 'Lazer', 'Ticket', 6),
  ('saude', 'Saúde', 'HeartPulse', 7), ('outros', 'Outros', 'Shapes', 8),
  ('cozinha', 'Cozinha', 'House', 1), ('eletrodomesticos', 'Eletrodomésticos', 'House', 2), ('moveis', 'Móveis', 'House', 3),
  ('limpeza-organizacao', 'Limpeza e organização', 'House', 4), ('decoracao', 'Decoração', 'House', 5),
  ('passagens', 'Passagens', 'Plane', 1), ('pacotes', 'Pacotes', 'Plane', 2), ('hoteis', 'Hotéis', 'Plane', 3),
  ('delivery', 'Delivery', 'Utensils', 1), ('mercado', 'Mercado', 'Utensils', 2),
  ('computadores', 'Computadores', 'Laptop', 1), ('celulares', 'Celulares', 'Laptop', 2), ('acessorios', 'Acessórios', 'Laptop', 3)
) as v(slug, name, icon, sort)
where c.household_id is null and c.slug = v.slug;

-- 2) cada casa tem a PRÓPRIA árvore (o design permite renomear, mover e excluir qualquer categoria).
--    A global vira só o modelo copiado na criação da casa.
create or replace function copy_category_tree(p_household uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r record; v_new uuid;
begin
  if exists (select 1 from categories where household_id = p_household) then return; end if;
  create temp table if not exists _cat_map (old_id uuid primary key, new_id uuid) on commit drop;
  for r in select * from categories where household_id is null and parent_id is null order by sort loop
    insert into categories (household_id, slug, name, icon, criteria_kind, sort)
    values (p_household, r.slug, r.name, r.icon, r.criteria_kind, r.sort) returning id into v_new;
    insert into _cat_map values (r.id, v_new);
  end loop;
  for r in select c.*, m.new_id as new_parent from categories c join _cat_map m on m.old_id = c.parent_id where c.household_id is null order by c.sort loop
    insert into categories (household_id, parent_id, slug, name, icon, criteria_kind, sort)
    values (p_household, r.new_parent, r.slug, r.name, r.icon, r.criteria_kind, r.sort) returning id into v_new;
    insert into _cat_map values (r.id, v_new);
  end loop;
  update watches w set category_id = m.new_id from _cat_map m where w.household_id = p_household and w.category_id = m.old_id;
  update watches w set subcategory_id = m.new_id from _cat_map m where w.household_id = p_household and w.subcategory_id = m.old_id;
  delete from _cat_map;
end $$;
revoke all on function copy_category_tree(uuid) from public, anon, authenticated;

select copy_category_tree(id) from households;

-- excluir categoria sem deixar monitoramentos órfãos (move antes). Respeita a RLS (security invoker).
create or replace function delete_category(p_id uuid, p_move_to uuid default null) returns void
language plpgsql security invoker set search_path = public as $$
declare v_cat categories; v_target categories; v_ids uuid[]; v_deps int;
begin
  select * into v_cat from categories where id = p_id and household_id = current_household_id();
  if not found then raise exception 'category not found'; end if;
  v_ids := array(select id from categories where id = p_id or parent_id = p_id);
  select count(*) into v_deps from watches where subcategory_id = any(v_ids) or category_id = any(v_ids);
  if v_deps > 0 then
    if p_move_to is null then raise exception 'has % dependent watches', v_deps using errcode = 'P0001', hint = 'HAS_DEPENDENTS'; end if;
    select * into v_target from categories where id = p_move_to and household_id = current_household_id() and parent_id is not null;
    if not found or p_move_to = any(v_ids) then raise exception 'invalid target category'; end if;
    update watches set subcategory_id = v_target.id, category_id = v_target.parent_id
      where subcategory_id = any(v_ids) or category_id = any(v_ids);
  end if;
  delete from categories where id = p_id;
end $$;

-- ================================================================ B2 + arquivar: frequência por monitoramento
alter table watches
  add column if not exists description text,
  add column if not exists frequency text not null default 'instant' check (frequency in ('instant', 'interval', 'daily', 'urgent_only')),
  add column if not exists interval_hours int check (interval_hours in (2, 4, 6, 12)),
  add column if not exists daily_time time,
  add column if not exists daily_limit int check (daily_limit between 1 and 50),
  add column if not exists archived_at timestamptz;
create index if not exists watches_active_idx on watches(household_id) where archived_at is null;

-- ================================================================ B3/B4/B5: preferências pessoais
alter table notification_prefs
  add column if not exists enabled boolean not null default true,
  add column if not exists quiet_enabled boolean not null default true,
  add column if not exists allow_urgent_in_quiet boolean not null default false,
  add column if not exists lockscreen_details boolean not null default true;
alter table notification_prefs alter column daily_limit set default 5;
alter table notification_prefs alter column quiet_end set default '08:00';
-- daily_limit agora pode ser "sem limite" (null)
alter table notification_prefs alter column daily_limit drop not null;
-- quem ainda está no padrão antigo passa para o novo (decisão 3 e design 22–08)
update notification_prefs set daily_limit = 5 where daily_limit = 12;
update notification_prefs set quiet_end = '08:00' where quiet_end = '07:00';

-- ================================================================ B6: resultado por critério
alter table matches add column if not exists criteria_results jsonb not null default '[]';

-- ================================================================ B8: feedback pessoal por achado
create table if not exists match_feedback (
  match_id uuid not null references matches(id) on delete cascade,
  profile_id uuid not null references profiles(id) on delete cascade,
  value text check (value in ('like', 'dislike')),
  less_reason text check (less_reason in ('not_interested', 'still_expensive', 'other_brand', 'other_stores', 'too_similar')),
  updated_at timestamptz not null default now(),
  primary key (match_id, profile_id)
);
alter table match_feedback enable row level security;
drop policy if exists match_feedback_own on match_feedback;
create policy match_feedback_own on match_feedback for select to authenticated using (profile_id = current_profile_id());
grant select on match_feedback to authenticated;
grant all on match_feedback to service_role;

-- like/dislike (null limpa) e "menos disso". Ajusta o limiar pessoal daquele monitoramento (±15).
create or replace function set_match_feedback(p_match_id uuid, p_value text, p_less_reason text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_profile uuid := current_profile_id();
  v_watch uuid;
  v_prev text;
  v_delta numeric := 0;
  v_old numeric;
  v_new numeric;
begin
  if v_profile is null then raise exception 'no profile for user'; end if;
  select watch_id into v_watch from matches where id = p_match_id and household_id = current_household_id();
  if v_watch is null then raise exception 'match not found'; end if;
  if p_value is not null and p_value not in ('like', 'dislike') then raise exception 'invalid value'; end if;

  select value into v_prev from match_feedback where match_id = p_match_id and profile_id = v_profile;
  insert into match_feedback (match_id, profile_id, value, less_reason, updated_at)
  values (p_match_id, v_profile, p_value, p_less_reason, now())
  on conflict (match_id, profile_id) do update
    set value = excluded.value, less_reason = coalesce(excluded.less_reason, match_feedback.less_reason), updated_at = now();

  -- desfaz o efeito do valor anterior e aplica o novo (tocar de novo limpa sem acumular)
  v_delta := coalesce(case v_prev when 'like' then 1 when 'dislike' then -2 end, 0)
           + coalesce(case p_value when 'like' then -1 when 'dislike' then 2 end, 0)
           + case when p_less_reason is not null then 5 else 0 end;
  if v_delta = 0 then return jsonb_build_object('ok', true); end if;

  select coalesce((watch_overrides -> v_watch::text ->> 'threshold_adjust')::numeric, 0) into v_old from notification_prefs where profile_id = v_profile;
  v_new := greatest(-15, least(15, coalesce(v_old, 0) + v_delta));
  update notification_prefs
    set watch_overrides = jsonb_set(watch_overrides, array[v_watch::text], coalesce(watch_overrides -> v_watch::text, '{}') || jsonb_build_object('threshold_adjust', v_new))
  where profile_id = v_profile;
  insert into threshold_adjustments(profile_id, watch_id, delta, new_value, reason)
  values (v_profile, v_watch, v_new - coalesce(v_old, 0), v_new, 'feedback:' || coalesce(p_less_reason, p_value, 'clear'));
  -- notificação correspondente fica marcada como aberta
  update notifications set opened_at = coalesce(opened_at, now()), status = case when status in ('sent', 'grouped') then 'opened' else status end
    where match_id = p_match_id and profile_id = v_profile;
  return jsonb_build_object('ok', true, 'watch_id', v_watch, 'threshold_adjust', v_new);
end $$;

-- "Silenciar só para mim": preferência pessoal, não mexe no monitoramento da casa
create or replace function mute_watch_for_me(p_watch_id uuid, p_muted boolean) returns void
language plpgsql security definer set search_path = public as $$
declare v_profile uuid := current_profile_id();
begin
  if not exists (select 1 from watches where id = p_watch_id and household_id = current_household_id()) then raise exception 'watch not found'; end if;
  update notification_prefs
    set watch_overrides = jsonb_set(watch_overrides, array[p_watch_id::text], coalesce(watch_overrides -> p_watch_id::text, '{}') || jsonb_build_object('muted', p_muted))
  where profile_id = v_profile;
end $$;

-- ================================================================ notificações: lido, resumo por item
alter table notifications add column if not exists digest_due_at timestamptz;
create index if not exists notifications_grouped_due on notifications(profile_id, digest_due_at) where status = 'grouped' and digest_id is null;

create or replace function mark_all_notifications_read() returns int
language sql security definer set search_path = public as $$
  with u as (
    update notifications set opened_at = now(), status = case when status in ('sent', 'grouped') then 'opened' else status end
    where profile_id = current_profile_id() and opened_at is null and kind in ('match', 'digest') and status in ('sent', 'grouped', 'opened')
    returning 1
  ) select count(*)::int from u
$$;

-- ================================================================ B10: etapas reais do teste de site
alter table site_tests
  add column if not exists stage text not null default 'validating_url'
    check (stage in ('validating_url', 'connecting', 'detecting_offers', 'building_preview', 'complete', 'failed')),
  add column if not exists detected_name text,
  add column if not exists fields jsonb not null default '[]';
drop policy if exists site_tests_read on site_tests;
create policy site_tests_read on site_tests for select to authenticated using (household_id = current_household_id());

-- ================================================================ B14: casa, perfis e convites
alter table profiles add column if not exists email text;

-- Primeiro login: assume um perfil ainda sem dono da casa, SOMENTE para e-mails autorizados
-- (app_config 'allowed_emails' = ["...", "..."], configurado fora do repositório).
create or replace function bootstrap_household(p_name text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_profile uuid; v_email text := lower(coalesce(auth.jwt() ->> 'email', '')); v_allowed jsonb;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select id into v_profile from profiles where user_id = auth.uid();
  if v_profile is not null then return v_profile; end if;
  select value into v_allowed from app_config where key = 'allowed_emails';
  if v_allowed is null or not exists (select 1 from jsonb_array_elements_text(v_allowed) e where lower(e) = v_email) then
    raise exception 'email not allowed' using hint = 'NOT_ALLOWED';
  end if;
  select id into v_profile from profiles where user_id is null and role = 'admin' order by created_at limit 1 for update;
  if v_profile is null then raise exception 'household full' using hint = 'HOUSEHOLD_FULL'; end if;
  update profiles set user_id = auth.uid(), email = v_email, name = coalesce(nullif(trim(p_name), ''), name) where id = v_profile;
  return v_profile;
end $$;

-- Convite por e-mail para a segunda pessoa (até 2 membros). Devolve o código para o link /convite/[code].
create or replace function create_invite(p_email text) returns text
language plpgsql security definer set search_path = public as $$
declare v_hh uuid := current_household_id(); v_slot uuid; v_code text; v_email text := lower(trim(p_email));
begin
  if v_hh is null then raise exception 'no household'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'invalid email' using hint = 'VALIDATION'; end if;
  select id into v_slot from profiles where household_id = v_hh and user_id is null order by created_at limit 1;
  if v_slot is null then raise exception 'household full' using hint = 'HOUSEHOLD_FULL'; end if;
  delete from invites where household_id = v_hh and accepted_at is null;
  insert into invites (household_id, profile_id, email, created_by)
  values (v_hh, v_slot, v_email, current_profile_id()) returning code into v_code;
  return v_code;
end $$;

create or replace function cancel_invite() returns void
language sql security definer set search_path = public as $$
  delete from invites where household_id = current_household_id() and accepted_at is null
$$;

-- aceitar: o e-mail logado precisa ser o convidado
create or replace function accept_invite(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_inv invites; v_profile uuid; v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  select * into v_inv from invites where code = p_code and accepted_at is null and expires_at > now();
  if not found then raise exception 'invalid invite' using hint = 'INVALID_INVITE'; end if;
  if v_inv.email is not null and lower(v_inv.email) <> v_email then raise exception 'invite for another email' using hint = 'WRONG_EMAIL'; end if;
  if exists (select 1 from profiles where user_id = auth.uid()) then raise exception 'user already has a profile'; end if;
  update profiles set user_id = auth.uid(), email = v_email where id = v_inv.profile_id and user_id is null returning id into v_profile;
  if v_profile is null then raise exception 'household full' using hint = 'HOUSEHOLD_FULL'; end if;
  update invites set accepted_at = now() where id = v_inv.id;
  return v_profile;
end $$;

-- convite pendente visível para a casa (sem o código, que só quem criou recebe)
create or replace view v_pending_invite with (security_invoker = true) as
select household_id, email, created_at as sent_at, expires_at from invites where accepted_at is null and expires_at > now();

-- da outra pessoa, só a contagem de aparelhos conectados (nunca endpoints)
create or replace function partner_device_count() returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from push_subscriptions s join profiles p on p.id = s.profile_id
  where p.household_id = current_household_id() and p.id <> current_profile_id() and s.disabled_at is null
$$;

-- ================================================================ B11: "verificar novamente" com limite
create or replace function request_source_check(p_source text) returns void
language plpgsql security definer set search_path = public as $$
declare v_last timestamptz;
begin
  if current_household_id() is null then raise exception 'no household'; end if;
  select (value ->> p_source)::timestamptz into v_last from app_config where key = 'source_rechecks';
  if v_last is not null and v_last > now() - interval '5 minutes' then raise exception 'rate limited' using hint = 'RATE_LIMITED'; end if;
  insert into app_config (key, value) values ('source_rechecks', jsonb_build_object(p_source, now()))
    on conflict (key) do update set value = app_config.value || jsonb_build_object(p_source, now()), updated_at = now();
  perform dispatch_workflow('tick.yml', jsonb_build_object('trigger', 'manual', 'source', p_source, 'force', 'true'));
end $$;

-- ================================================================ B16: catálogo com o estado REAL das integrações
update sites set support_status = 'unavailable', status_reason = 'Integração prevista para a fase 2 do motor.' where household_id is null and adapter in ('pelando', 'melhores_destinos', 'rss');
update sites set support_status = 'unavailable', status_reason = 'Integração prevista para a fase 2 do motor. Depois: parcial (busca do site tem verificação de bot).'
  where household_id is null and adapter = 'amazon';
update sites set support_status = 'unavailable', status_reason = 'Integração prevista para a fase 2 do motor. Depois: parcial (só produtos de catálogo).'
  where household_id is null and adapter = 'mercadolivre';
update sites set support_status = 'unavailable', status_reason = 'Integração prevista para a fase 2 do motor.' where household_id is null and adapter = 'serpapi_flights';
update sites set support_status = 'unavailable', status_reason = 'Integração prevista para a fase 3 do motor. Sem API pública; o site responde 403 a acesso simples.'
  where household_id is null and adapter = 'ifood';
update sites set category_slugs = '{casa,eletronicos,comida,moda,lazer,saude,outros,viagens}' where household_id is null and adapter = 'promobit';
update sites set category_slugs = '{casa,eletronicos,moda,outros}' where household_id is null and adapter in ('havan_site', 'havan_instagram');

-- ================================================================ permissões das novas funções
revoke execute on function delete_category(uuid, uuid), set_match_feedback(uuid, text, text), mute_watch_for_me(uuid, boolean),
  mark_all_notifications_read(), bootstrap_household(text), create_invite(text), cancel_invite(), accept_invite(text),
  partner_device_count(), request_source_check(text) from public, anon;
grant execute on function delete_category(uuid, uuid), set_match_feedback(uuid, text, text), mute_watch_for_me(uuid, boolean),
  mark_all_notifications_read(), bootstrap_household(text), create_invite(text), cancel_invite(), accept_invite(text),
  partner_device_count(), request_source_check(text) to authenticated;
grant select on v_pending_invite to authenticated;
grant all on all functions in schema public to service_role;

-- push: a pessoa pode renomear/remover os próprios aparelhos (policy push_own já existe); exclusão = disabled
grant select, update, delete on push_subscriptions to authenticated;
