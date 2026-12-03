-- Achados: schema inicial (Fase 1)
-- Convenções: snake_case, uuid, timestamptz em UTC. Dinheiro em numeric(12,2) (BRL).

create extension if not exists pg_trgm;
create extension if not exists unaccent;

-- ---------------------------------------------------------------- enums
create type profile_role as enum ('admin', 'member');
create type support_status as enum ('supported', 'partial', 'experimental', 'unavailable');
create type health_status as enum ('ok', 'degraded', 'down', 'unknown');
create type sensitivity as enum ('conservative', 'balanced', 'aggressive');
create type notify_mode as enum ('instant', 'digest_hours', 'digest_daily', 'urgent_only');
create type notification_status as enum ('queued', 'sent', 'grouped', 'opened', 'failed', 'suppressed');
create type notification_kind as enum ('match', 'digest', 'system', 'test');
create type feedback_value as enum ('up', 'down', 'less');
create type offer_condition as enum ('new', 'used', 'refurbished', 'unknown');
create type site_test_status as enum ('queued', 'running', 'ok', 'partial', 'failed');

-- ---------------------------------------------------------------- casa e pessoas
create table households (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  default_cep text not null default '17500-000',
  default_city text not null default 'Marília-SP',
  timezone text not null default 'America/Sao_Paulo',
  created_at timestamptz not null default now()
);

create table profiles (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  user_id uuid unique references auth.users(id) on delete set null,
  name text not null,
  color text not null default '#7c3aed',
  role profile_role not null default 'member',
  created_at timestamptz not null default now()
);
create index on profiles(household_id);

create table invites (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  profile_id uuid references profiles(id) on delete cascade, -- perfil que será vinculado
  email text,
  code text not null unique default encode(gen_random_bytes(9), 'base64'),
  created_by uuid references profiles(id),
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);

create table push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  platform text not null default 'unknown', -- android | ios | desktop | unknown
  nickname text,
  user_agent text,
  created_at timestamptz not null default now(),
  last_ok_at timestamptz,
  last_error_at timestamptz,
  last_error text,
  failure_count int not null default 0,
  disabled_at timestamptz
);
create index on push_subscriptions(profile_id);

-- ---------------------------------------------------------------- catálogo
create table categories (
  id uuid primary key default gen_random_uuid(),
  household_id uuid references households(id) on delete cascade, -- null = global (seed)
  parent_id uuid references categories(id) on delete cascade,
  slug text not null,
  name text not null,
  icon text,
  criteria_kind text not null default 'common', -- chave do schema Zod: common|flight|package|hotel|delivery|grocery
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create unique index categories_slug_uq on categories (coalesce(household_id, '00000000-0000-0000-0000-000000000000'::uuid), slug);

create table sites (
  id uuid primary key default gen_random_uuid(),
  household_id uuid references households(id) on delete cascade, -- null = catálogo global
  name text not null,
  domain text not null,
  category_slugs text[] not null default '{}',
  adapter text not null default 'generic', -- id do SourceAdapter
  support_status support_status not null default 'experimental',
  status_reason text,
  alternative text,
  health health_status not null default 'unknown',
  config jsonb not null default '{}', -- url de busca, etc.
  recipe jsonb, -- receita aprendida pelo adaptador genérico
  added_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index sites_domain_uq on sites (coalesce(household_id, '00000000-0000-0000-0000-000000000000'::uuid), domain);

-- ---------------------------------------------------------------- monitoramentos
create table watches (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  owner_profile_id uuid references profiles(id) on delete set null, -- null = compartilhado
  recipient_profile_ids uuid[] not null default '{}', -- vazio = todos da casa
  title text not null,
  category_id uuid references categories(id) on delete set null,
  subcategory_id uuid references categories(id) on delete set null,
  query_text text,
  keywords text[] not null default '{}',
  brands_include text[] not null default '{}',
  brands_exclude text[] not null default '{}',
  terms_exclude text[] not null default '{}',
  product_url text,
  ean text,
  site_ids uuid[] not null default '{}', -- vazio = todas as fontes compatíveis
  criteria jsonb not null default '{}', -- validado pelo Zod conforme categories.criteria_kind
  cadence_minutes int not null default 60 check (cadence_minutes >= 15),
  sensitivity sensitivity not null default 'balanced',
  priority int not null default 2 check (priority between 1 and 3), -- 1 = alta
  threshold_adjust numeric(5,2) not null default 0, -- ajustado pelo feedback, limitado a ±15
  active boolean not null default true,
  paused_until timestamptz,
  cooldown_minutes int not null default 360,
  baseline_until timestamptz, -- partida a frio: até aqui só forma linha de base
  last_checked_at timestamptz,
  next_due_at timestamptz not null default now(),
  created_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on watches(household_id);
create index on watches(next_due_at) where active;

create table notification_prefs (
  profile_id uuid primary key references profiles(id) on delete cascade,
  mode notify_mode not null default 'instant',
  digest_every_hours int not null default 4 check (digest_every_hours between 1 and 24),
  digest_time time not null default '20:00',
  quiet_start time default '22:00',
  quiet_end time default '07:00',
  daily_limit int not null default 12 check (daily_limit between 0 and 100),
  urgent_daily_limit int not null default 5 check (urgent_daily_limit between 0 and 50),
  muted_category_ids uuid[] not null default '{}',
  watch_overrides jsonb not null default '{}', -- { "<watch_id>": { "mode": "...", "muted": bool, "threshold_adjust": n } }
  threshold_adjust numeric(5,2) not null default 0,
  telegram_chat_id text, -- fallback opcional (desligado se null)
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- ofertas
create table product_groups (
  id uuid primary key default gen_random_uuid(),
  canonical_title text not null,
  brand text,
  model text,
  ean text unique,
  match_key text unique, -- marca|modelo normalizados
  created_at timestamptz not null default now()
);
create index product_groups_title_trgm on product_groups using gin (canonical_title gin_trgm_ops);

create table offers (
  id uuid primary key default gen_random_uuid(),
  source text not null, -- id do adaptador (promobit, havan_site, havan_instagram...)
  external_id text not null,
  site_id uuid references sites(id) on delete set null,
  product_group_id uuid references product_groups(id) on delete set null,
  title text not null,
  store text,
  seller text,
  seller_official boolean,
  seller_reputation numeric(4,2), -- 0..5
  url text not null,
  canonical_url text,
  image_url text,
  price numeric(12,2) not null,
  list_price numeric(12,2), -- preço "de" anunciado
  shipping_cost numeric(12,2), -- null = desconhecido; 0 = grátis
  delivery_days int,
  store_pickup boolean,
  coupon_code text,
  coupon_value numeric(12,2),
  cashback_pct numeric(5,2),
  installments int,
  installments_interest_free boolean,
  installment_price numeric(12,2), -- total parcelado, se diferente do à vista
  rating numeric(3,2),
  review_count int,
  in_stock boolean,
  condition offer_condition not null default 'unknown',
  ean text,
  brand text,
  model text,
  attributes jsonb not null default '{}',
  community jsonb, -- { temperature, likes, comments, engagement, price_up_reports }
  local_store boolean not null default false, -- oferta de loja física (ex.: Havan Marília)
  flash boolean not null default false, -- relâmpago / só hoje
  expires_at timestamptz,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  last_price_change_at timestamptz,
  unique (source, external_id)
);
create index on offers(product_group_id);
create index on offers(last_seen_at desc);
create index offers_title_trgm on offers using gin (title gin_trgm_ops);

create table price_history (
  id bigint generated always as identity primary key,
  offer_id uuid not null references offers(id) on delete cascade,
  product_group_id uuid references product_groups(id) on delete set null,
  price numeric(12,2) not null,
  total_cost numeric(12,2),
  list_price numeric(12,2),
  observed_at timestamptz not null default now()
);
create index on price_history(offer_id, observed_at desc);
create index on price_history(product_group_id, observed_at desc);

-- ---------------------------------------------------------------- avaliação e notificação
create table matches (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  watch_id uuid not null references watches(id) on delete cascade,
  offer_id uuid not null references offers(id) on delete cascade,
  score int not null check (score between 0 and 100),
  passed boolean not null, -- passou nos obrigatórios e no limiar
  urgent boolean not null default false,
  total_cost numeric(12,2),
  criteria_met text[] not null default '{}',
  criteria_failed text[] not null default '{}',
  reason text not null, -- 1 linha, pt-BR
  breakdown jsonb not null default '{}', -- componentes do score e referências (mediana30, min90...)
  last_alert_price numeric(12,2),
  last_alert_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (watch_id, offer_id)
);
create index on matches(household_id, created_at desc);

create table digests (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles(id) on delete cascade,
  period_start timestamptz not null,
  period_end timestamptz not null,
  item_count int not null default 0,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);

create table notifications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles(id) on delete cascade,
  match_id uuid references matches(id) on delete cascade,
  digest_id uuid references digests(id) on delete set null,
  kind notification_kind not null default 'match',
  status notification_status not null default 'queued',
  urgent boolean not null default false,
  title text not null,
  body text not null,
  url text not null, -- deep link relativo ao PWA
  image_url text,
  tag text,
  scheduled_for timestamptz not null default now(),
  sent_at timestamptz,
  opened_at timestamptz,
  feedback feedback_value,
  feedback_at timestamptz,
  deliveries jsonb not null default '[]', -- [{subscription_id, status, at}]
  error text,
  created_at timestamptz not null default now()
);
create index on notifications(profile_id, created_at desc);
create index on notifications(status, scheduled_for) where status = 'queued';
create index on notifications(match_id);

create table threshold_adjustments (
  id bigint generated always as identity primary key,
  profile_id uuid not null references profiles(id) on delete cascade,
  watch_id uuid references watches(id) on delete cascade,
  notification_id uuid references notifications(id) on delete set null,
  delta numeric(5,2) not null,
  new_value numeric(5,2) not null,
  reason text not null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- operação
create table ticks (
  id uuid primary key default gen_random_uuid(),
  trigger text not null, -- pg_cron | schedule | manual | backfill
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  duration_ms int,
  billed_minutes int, -- arredondado para cima, como o Actions cobra
  summary jsonb not null default '{}',
  error text
);
create index on ticks(started_at desc);

create table source_runs (
  id bigint generated always as identity primary key,
  tick_id uuid references ticks(id) on delete set null,
  source text not null,
  watch_id uuid references watches(id) on delete set null,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  duration_ms int,
  ok boolean,
  items int not null default 0,
  new_offers int not null default 0,
  error text
);
create index on source_runs(source, started_at desc);

create table source_health (
  source text primary key,
  status health_status not null default 'unknown',
  essential boolean not null default false,
  cadence_minutes int not null default 60,
  next_due_at timestamptz not null default now(),
  consecutive_failures int not null default 0,
  last_ok_at timestamptz,
  last_error_at timestamptz,
  last_error text,
  alerted_at timestamptz, -- aviso técnico enviado
  recovered_at timestamptz,
  updated_at timestamptz not null default now()
);

create table quota_usage (
  provider text not null, -- serpapi | apify | anthropic | github_actions | travelpayouts
  period text not null, -- 'YYYY-MM'
  units numeric(14,2) not null default 0, -- buscas, minutos, resultados
  cost_usd numeric(10,4) not null default 0,
  limit_units numeric(14,2),
  limit_usd numeric(10,4),
  updated_at timestamptz not null default now(),
  primary key (provider, period)
);

create table llm_usage (
  id bigint generated always as identity primary key,
  purpose text not null, -- flyer_vision | generic_recipe | product_match | text_to_watch | reason
  model text not null,
  input_tokens int not null,
  output_tokens int not null,
  cost_usd numeric(10,6) not null,
  ref text,
  created_at timestamptz not null default now()
);

create table site_tests (
  id uuid primary key default gen_random_uuid(),
  household_id uuid references households(id) on delete cascade,
  site_id uuid references sites(id) on delete cascade,
  url text not null,
  requested_by uuid references profiles(id) on delete set null,
  status site_test_status not null default 'queued',
  preview jsonb not null default '[]', -- até 5 ofertas normalizadas
  fields_found text[] not null default '{}',
  criteria_supported text[] not null default '{}',
  error text,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);

-- itens já processados (ex.: posts do Instagram lidos pelo LLM, URLs do Pelando)
create table seen_items (
  source text not null,
  external_id text not null,
  seen_at timestamptz not null default now(),
  data jsonb,
  primary key (source, external_id)
);

create table app_config (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- funções de apoio
create or replace function touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

create trigger watches_touch before update on watches for each row execute function touch_updated_at();
create trigger sites_touch before update on sites for each row execute function touch_updated_at();
create trigger matches_touch before update on matches for each row execute function touch_updated_at();
create trigger prefs_touch before update on notification_prefs for each row execute function touch_updated_at();

-- casa e perfil do usuário logado
create or replace function current_profile_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from profiles where user_id = auth.uid()
$$;

create or replace function current_household_id() returns uuid
language sql stable security definer set search_path = public as $$
  select household_id from profiles where user_id = auth.uid()
$$;

-- partida a frio: monitoramento novo forma linha de base por 24h
create or replace function watches_set_baseline() returns trigger language plpgsql as $$
begin
  if new.baseline_until is null then new.baseline_until := now() + interval '24 hours'; end if;
  return new;
end $$;
create trigger watches_baseline before insert on watches for each row execute function watches_set_baseline();

-- preferências criadas junto com o perfil
create or replace function profiles_default_prefs() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into notification_prefs(profile_id) values (new.id) on conflict do nothing;
  return new;
end $$;
create trigger profiles_prefs after insert on profiles for each row execute function profiles_default_prefs();
