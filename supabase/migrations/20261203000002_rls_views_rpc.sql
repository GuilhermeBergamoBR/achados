-- RLS, views e RPCs consumidos pelo PWA (parte 2). Ver docs/CONTRACT.md.

-- ---------------------------------------------------------------- RLS
alter table households enable row level security;
alter table profiles enable row level security;
alter table invites enable row level security;
alter table push_subscriptions enable row level security;
alter table categories enable row level security;
alter table sites enable row level security;
alter table watches enable row level security;
alter table notification_prefs enable row level security;
alter table product_groups enable row level security;
alter table offers enable row level security;
alter table price_history enable row level security;
alter table matches enable row level security;
alter table digests enable row level security;
alter table notifications enable row level security;
alter table threshold_adjustments enable row level security;
alter table ticks enable row level security;
alter table source_runs enable row level security;
alter table source_health enable row level security;
alter table quota_usage enable row level security;
alter table llm_usage enable row level security;
alter table site_tests enable row level security;
alter table seen_items enable row level security; -- sem policies: só service role
alter table app_config enable row level security; -- sem policies: só service role

create policy households_read on households for select to authenticated using (id = current_household_id());
create policy households_update on households for update to authenticated
  using (id = current_household_id() and exists (select 1 from profiles p where p.user_id = auth.uid() and p.role = 'admin'));

create policy profiles_read on profiles for select to authenticated using (household_id = current_household_id());
create policy profiles_update_self on profiles for update to authenticated using (user_id = auth.uid()) with check (household_id = current_household_id());

create policy invites_admin on invites for all to authenticated
  using (household_id = current_household_id() and exists (select 1 from profiles p where p.user_id = auth.uid() and p.role = 'admin'))
  with check (household_id = current_household_id());

create policy push_own on push_subscriptions for all to authenticated
  using (profile_id = current_profile_id()) with check (profile_id = current_profile_id());

create policy categories_read on categories for select to authenticated using (household_id is null or household_id = current_household_id());
create policy categories_write on categories for all to authenticated
  using (household_id = current_household_id()) with check (household_id = current_household_id());

create policy sites_read on sites for select to authenticated using (household_id is null or household_id = current_household_id());
create policy sites_write on sites for all to authenticated
  using (household_id = current_household_id()) with check (household_id = current_household_id());

create policy watches_all on watches for all to authenticated
  using (household_id = current_household_id()) with check (household_id = current_household_id());

create policy prefs_read on notification_prefs for select to authenticated
  using (profile_id in (select id from profiles where household_id = current_household_id()));
create policy prefs_write_self on notification_prefs for update to authenticated
  using (profile_id = current_profile_id()) with check (profile_id = current_profile_id());

-- dados de mercado: leitura para qualquer usuário autenticado
create policy product_groups_read on product_groups for select to authenticated using (true);
create policy offers_read on offers for select to authenticated using (true);
create policy price_history_read on price_history for select to authenticated using (true);

create policy matches_read on matches for select to authenticated using (household_id = current_household_id());
create policy digests_read on digests for select to authenticated using (profile_id = current_profile_id());
create policy notifications_read on notifications for select to authenticated using (profile_id = current_profile_id());
create policy thresholds_read on threshold_adjustments for select to authenticated using (profile_id = current_profile_id());

create policy ticks_read on ticks for select to authenticated using (true);
create policy source_runs_read on source_runs for select to authenticated using (true);
create policy source_health_read on source_health for select to authenticated using (true);
create policy quota_read on quota_usage for select to authenticated using (true);
create policy llm_usage_read on llm_usage for select to authenticated using (true);

create policy site_tests_read on site_tests for select to authenticated using (household_id = current_household_id());

-- ---------------------------------------------------------------- views (security_invoker => respeitam RLS)
create or replace view v_feed with (security_invoker = true) as
select
  m.id as match_id,
  m.watch_id,
  w.title as watch_title,
  w.category_id,
  m.offer_id,
  o.title,
  o.store,
  o.image_url,
  o.url,
  o.price,
  o.list_price,
  m.total_cost,
  m.score,
  m.urgent,
  m.reason,
  m.criteria_met,
  m.criteria_failed,
  o.source,
  o.local_store,
  o.flash,
  o.expires_at,
  o.product_group_id,
  m.created_at,
  m.updated_at,
  n.id as notification_id,
  n.status as notification_status,
  n.feedback
from matches m
join watches w on w.id = m.watch_id
join offers o on o.id = m.offer_id
left join lateral (
  select id, status, feedback from notifications
  where match_id = m.id and profile_id = current_profile_id()
  order by created_at desc limit 1
) n on true
where m.passed;

create or replace view v_source_health with (security_invoker = true) as
select
  h.source, h.status, h.essential, h.cadence_minutes, h.next_due_at, h.consecutive_failures,
  h.last_ok_at, h.last_error_at, h.last_error,
  (select count(*) from source_runs r where r.source = h.source and r.started_at > now() - interval '24 hours') as runs_24h,
  (select count(*) from source_runs r where r.source = h.source and r.started_at > now() - interval '24 hours' and r.ok) as ok_24h,
  (select coalesce(sum(new_offers), 0) from source_runs r where r.source = h.source and r.started_at > now() - interval '24 hours') as new_offers_24h
from source_health h;

create or replace view v_quotas with (security_invoker = true) as
select
  q.provider, q.period, q.units, q.limit_units, q.cost_usd, q.limit_usd,
  case when q.limit_units > 0 then round(100 * q.units / q.limit_units, 1) end as pct_units,
  case when q.limit_usd > 0 then round(100 * q.cost_usd / q.limit_usd, 1) end as pct_usd
from quota_usage q
where q.period = to_char(now() at time zone 'America/Sao_Paulo', 'YYYY-MM');

-- ---------------------------------------------------------------- RPCs
create or replace function get_offer_detail(p_offer_id uuid) returns jsonb
language sql stable security invoker set search_path = public as $$
  select jsonb_build_object(
    'offer', to_jsonb(o) - 'attributes',
    'attributes', o.attributes,
    'history', coalesce((
      select jsonb_agg(jsonb_build_object('price', ph.price, 'total_cost', ph.total_cost, 'observed_at', ph.observed_at) order by ph.observed_at)
      from price_history ph
      where (ph.offer_id = o.id or (o.product_group_id is not null and ph.product_group_id = o.product_group_id))
        and ph.observed_at > now() - interval '180 days'
    ), '[]'),
    'stats', (
      select jsonb_build_object(
        'median_30d', percentile_cont(0.5) within group (order by ph.price) filter (where ph.observed_at > now() - interval '30 days'),
        'min_90d', min(ph.price) filter (where ph.observed_at > now() - interval '90 days'),
        'min_ever', min(ph.price)
      ) from price_history ph
      where ph.offer_id = o.id or (o.product_group_id is not null and ph.product_group_id = o.product_group_id)
    ),
    'other_stores', coalesce((
      select jsonb_agg(jsonb_build_object('offer_id', x.id, 'store', x.store, 'price', x.price, 'shipping_cost', x.shipping_cost, 'url', x.url, 'last_seen_at', x.last_seen_at) order by x.price)
      from offers x
      where o.product_group_id is not null and x.product_group_id = o.product_group_id and x.id <> o.id
        and x.last_seen_at > now() - interval '7 days'
    ), '[]'),
    'matches', coalesce((
      select jsonb_agg(jsonb_build_object('match_id', m.id, 'watch_id', m.watch_id, 'score', m.score, 'reason', m.reason,
        'criteria_met', m.criteria_met, 'criteria_failed', m.criteria_failed, 'breakdown', m.breakdown, 'urgent', m.urgent))
      from matches m where m.offer_id = o.id
    ), '[]')
  )
  from offers o where o.id = p_offer_id
$$;

create or replace function get_digest(p_digest_id uuid) returns jsonb
language sql stable security invoker set search_path = public as $$
  select jsonb_build_object(
    'digest', to_jsonb(d),
    'items', coalesce((
      select jsonb_agg(to_jsonb(f) order by f.score desc)
      from notifications n join v_feed f on f.match_id = n.match_id
      where n.digest_id = d.id
    ), '[]')
  ) from digests d where d.id = p_digest_id
$$;

create or replace function get_summary() returns jsonb
language sql stable security invoker set search_path = public as $$
  select jsonb_build_object(
    'active_watches', (select count(*) from watches where active and (paused_until is null or paused_until < now())),
    'matches_24h', (select count(*) from matches where passed and created_at > now() - interval '24 hours'),
    'urgent_24h', (select count(*) from matches where passed and urgent and created_at > now() - interval '24 hours'),
    'unread', (select count(*) from notifications where profile_id = current_profile_id() and status in ('sent', 'grouped') and opened_at is null),
    'last_tick', (select to_jsonb(t) from ticks t order by started_at desc limit 1),
    'sources_down', (select count(*) from source_health where status = 'down')
  )
$$;

create or replace function mark_notification_opened(p_notification_id uuid) returns void
language sql security definer set search_path = public as $$
  update notifications set status = 'opened', opened_at = coalesce(opened_at, now())
  where id = p_notification_id and profile_id = current_profile_id()
$$;

-- feedback 👍/👎/"menos disso": ajusta o limiar da pessoa naquele monitoramento (±15 no máximo)
create or replace function submit_feedback(p_notification_id uuid, p_value feedback_value) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_profile uuid := current_profile_id();
  v_watch uuid;
  v_delta numeric;
  v_old numeric;
  v_new numeric;
begin
  update notifications set feedback = p_value, feedback_at = now(),
    status = case when status in ('sent', 'grouped') then 'opened' else status end,
    opened_at = coalesce(opened_at, now())
  where id = p_notification_id and profile_id = v_profile
  returning (select watch_id from matches where id = notifications.match_id) into v_watch;
  if not found then raise exception 'notification not found'; end if;
  if v_watch is null then return jsonb_build_object('ok', true); end if;

  v_delta := case p_value when 'up' then -1 when 'down' then 2 when 'less' then 5 end;
  select coalesce((watch_overrides -> v_watch::text ->> 'threshold_adjust')::numeric, 0) into v_old
    from notification_prefs where profile_id = v_profile;
  v_new := greatest(-15, least(15, coalesce(v_old, 0) + v_delta));

  update notification_prefs
    set watch_overrides = jsonb_set(watch_overrides, array[v_watch::text],
      coalesce(watch_overrides -> v_watch::text, '{}') || jsonb_build_object('threshold_adjust', v_new))
  where profile_id = v_profile;

  insert into threshold_adjustments(profile_id, watch_id, notification_id, delta, new_value, reason)
  values (v_profile, v_watch, p_notification_id, v_new - coalesce(v_old, 0), v_new, 'feedback:' || p_value);

  return jsonb_build_object('ok', true, 'watch_id', v_watch, 'threshold_adjust', v_new);
end $$;

create or replace function register_push_subscription(
  p_endpoint text, p_p256dh text, p_auth text, p_platform text default 'unknown',
  p_nickname text default null, p_user_agent text default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_profile uuid := current_profile_id(); v_id uuid;
begin
  if v_profile is null then raise exception 'no profile for user'; end if;
  insert into push_subscriptions(profile_id, endpoint, p256dh, auth, platform, nickname, user_agent)
  values (v_profile, p_endpoint, p_p256dh, p_auth, coalesce(p_platform, 'unknown'), p_nickname, p_user_agent)
  on conflict (endpoint) do update set profile_id = excluded.profile_id, p256dh = excluded.p256dh, auth = excluded.auth,
    platform = excluded.platform, nickname = coalesce(excluded.nickname, push_subscriptions.nickname),
    user_agent = excluded.user_agent, disabled_at = null, failure_count = 0
  returning id into v_id;
  return v_id;
end $$;

-- pareamento sem login (página de teste da Fase 1): código de uso único, válido por 2h, gerado pelo worker
create or replace function pair_push_subscription(
  p_code text, p_endpoint text, p_p256dh text, p_auth text, p_platform text default 'unknown',
  p_nickname text default null, p_user_agent text default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_cfg jsonb; v_id uuid;
begin
  select value into v_cfg from app_config where key = 'push_pairing';
  if v_cfg is null or v_cfg ->> 'code' is distinct from p_code or (v_cfg ->> 'expires_at')::timestamptz < now() then
    raise exception 'invalid or expired pairing code';
  end if;
  insert into push_subscriptions(profile_id, endpoint, p256dh, auth, platform, nickname, user_agent)
  values ((v_cfg ->> 'profile_id')::uuid, p_endpoint, p_p256dh, p_auth, coalesce(p_platform, 'unknown'), p_nickname, p_user_agent)
  on conflict (endpoint) do update set profile_id = excluded.profile_id, p256dh = excluded.p256dh, auth = excluded.auth,
    disabled_at = null, failure_count = 0
  returning id into v_id;
  delete from app_config where key = 'push_pairing';
  return v_id;
end $$;

-- aceitar convite: vincula o usuário logado ao perfil do convite
create or replace function accept_invite(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_inv invites; v_profile uuid;
begin
  select * into v_inv from invites where code = p_code and accepted_at is null and expires_at > now();
  if not found then raise exception 'invalid invite'; end if;
  if exists (select 1 from profiles where user_id = auth.uid()) then raise exception 'user already has a profile'; end if;
  if v_inv.profile_id is not null then
    update profiles set user_id = auth.uid() where id = v_inv.profile_id and user_id is null returning id into v_profile;
  end if;
  if v_profile is null then
    insert into profiles(household_id, user_id, name) values (v_inv.household_id, auth.uid(), coalesce(v_inv.email, 'Nova pessoa'))
    returning id into v_profile;
  end if;
  update invites set accepted_at = now() where id = v_inv.id;
  return v_profile;
end $$;

grant execute on function get_offer_detail(uuid), get_digest(uuid), get_summary(), mark_notification_opened(uuid),
  submit_feedback(uuid, feedback_value), register_push_subscription(text, text, text, text, text, text), accept_invite(text)
  to authenticated;
grant execute on function pair_push_subscription(text, text, text, text, text, text, text) to anon, authenticated;
revoke execute on function pair_push_subscription(text, text, text, text, text, text, text) from public;
