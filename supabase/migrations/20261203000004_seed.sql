-- Seeds idempotentes: categorias, catálogo de sites, saúde das fontes, limites e a casa.

-- ---------------------------------------------------------------- categorias (globais)
insert into categories (slug, name, icon, criteria_kind, sort) values
  ('viagens', 'Viagens', '✈️', 'common', 1),
  ('comida', 'Comida', '🍽️', 'common', 2),
  ('casa', 'Casa', '🏠', 'common', 3),
  ('eletronicos', 'Eletrônicos', '📱', 'common', 4),
  ('outros', 'Outros', '🛍️', 'common', 5)
on conflict do nothing;

insert into categories (slug, name, icon, criteria_kind, sort, parent_id)
select v.slug, v.name, v.icon, v.kind, v.sort, p.id
from (values
  ('viagens', 'passagens-aereas', 'Passagens aéreas', '🛫', 'flight', 1),
  ('viagens', 'pacotes', 'Pacotes', '🧳', 'package', 2),
  ('viagens', 'hoteis', 'Hotéis', '🏨', 'hotel', 3),
  ('comida', 'delivery', 'Delivery', '🛵', 'delivery', 1),
  ('comida', 'mercado', 'Mercado', '🛒', 'grocery', 2),
  ('casa', 'cozinha', 'Cozinha', '🍳', 'common', 1),
  ('casa', 'eletroportateis', 'Eletroportáteis', '🔌', 'common', 2),
  ('casa', 'eletrodomesticos', 'Eletrodomésticos', '🧺', 'common', 3),
  ('casa', 'cama-mesa-banho', 'Cama/mesa/banho', '🛏️', 'common', 4),
  ('casa', 'moveis-decoracao', 'Móveis e decoração', '🛋️', 'common', 5),
  ('eletronicos', 'celulares', 'Celulares', '📱', 'common', 1),
  ('eletronicos', 'informatica', 'Informática', '💻', 'common', 2),
  ('eletronicos', 'tv-audio', 'TV/áudio', '📺', 'common', 3)
) as v(parent_slug, slug, name, icon, kind, sort)
join categories p on p.slug = v.parent_slug and p.household_id is null and p.parent_id is null
on conflict do nothing;

-- ---------------------------------------------------------------- catálogo de sites (global)
insert into sites (name, domain, category_slugs, adapter, support_status, status_reason, alternative) values
  ('Promobit', 'promobit.com.br', '{casa,eletronicos,comida,outros,viagens}', 'promobit', 'supported',
    'API JSON pública usada pelo próprio site (ofertas recentes + busca).', null),
  ('Pelando', 'pelando.com.br', '{casa,eletronicos,comida,outros,viagens}', 'pelando', 'supported',
    'Sem API/RSS: sitemap de promoções recentes + página SSR da oferta.', null),
  ('Havan', 'havan.com.br', '{casa,eletronicos,outros}', 'havan_site', 'supported',
    'Busca do site (atributos data-price-*). A Cloudflare às vezes bloqueia.', 'Instagram da Havan Marília'),
  ('Havan Marília (Instagram)', 'instagram.com/havanmariliaoficial', '{casa,eletronicos,outros}', 'havan_instagram', 'supported',
    'Posts via Apify; encartes lidos pela visão do LLM. Ofertas da loja física.', null),
  ('Amazon', 'amazon.com.br', '{casa,eletronicos,outros}', 'amazon', 'partial',
    'Creators API exige conta de Associados com vendas; a busca do site tem verificação de bot.',
    'Ofertas via Promobit/Pelando + página do produto por URL (cache 6h).'),
  ('Mercado Livre', 'mercadolivre.com.br', '{casa,eletronicos,outros}', 'mercadolivre', 'partial',
    '/sites/MLB/search devolve 403 mesmo com token; só o catálogo (/products/search) funciona.',
    'Anúncios fora do catálogo via Promobit/Pelando.'),
  ('iFood', 'ifood.com.br', '{comida}', 'ifood', 'experimental',
    'Sem API pública; o site responde 403 a acesso simples. Playwright com endereço fixo, best effort.',
    'Cupons de iFood via Promobit/Pelando.'),
  ('Google Flights', 'google.com/travel/flights', '{viagens}', 'serpapi_flights', 'supported',
    'Via SerpApi (250 buscas/mês grátis) com price_insights.', null),
  ('Skyscanner', 'skyscanner.com.br', '{viagens}', 'none', 'partial',
    'Página em JS e termos proíbem automação.', 'parcial: via Google Flights'),
  ('Decolar', 'decolar.com', '{viagens}', 'none', 'partial',
    'Site responde 403 a acesso automatizado.', 'parcial: via Google Flights'),
  ('Azul', 'voeazul.com.br', '{viagens}', 'none', 'partial',
    'Site responde 403 a acesso automatizado.', 'parcial: via Google Flights'),
  ('Melhores Destinos', 'melhoresdestinos.com.br', '{viagens}', 'rss', 'supported',
    'RSS oficial de promoções.', null)
on conflict do nothing;

-- ---------------------------------------------------------------- saúde/cadência das fontes
insert into source_health (source, essential, cadence_minutes) values
  ('promobit', true, 15),
  ('havan_site', false, 180),
  ('havan_instagram', true, 360)
on conflict (source) do nothing;

-- ---------------------------------------------------------------- limites rígidos (lidos pelo worker)
insert into app_config (key, value) values
  ('limits', '{
    "anthropic_usd_month": 3,
    "apify_usd_month": 4.5,
    "serpapi_searches_month": 250,
    "serpapi_reserved_for_confirmation_pct": 20,
    "actions_minutes_month": 6000,
    "max_pushes_per_tick": 20
  }'::jsonb)
on conflict (key) do nothing;

-- ---------------------------------------------------------------- a casa (dois perfis; vincular com convites)
do $$
declare v_hh uuid;
begin
  if not exists (select 1 from households) then
    insert into households (name) values ('Nossa casa') returning id into v_hh;
    insert into profiles (household_id, name, color, role) values
      (v_hh, 'Gui', '#2563eb', 'admin'),
      (v_hh, 'Esposa', '#db2777', 'admin');
  end if;
end $$;
