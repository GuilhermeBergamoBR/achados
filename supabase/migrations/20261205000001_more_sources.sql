-- Fontes da fase 2: Pelando, Melhores Destinos, Amazon, Mercado Livre, Google Flights (Apify) e iFood (via agregadores).
-- Azul, Decolar e Skyscanner não têm acesso automatizado permitido: ficam parciais, cobertos pelo Google Flights.
update sites set adapter = 'pelando', support_status = 'supported',
  status_reason = 'Feed de recentes e busca do site (dados da própria página). Temperatura da comunidade.', alternative = null
where household_id is null and domain = 'pelando.com.br';

update sites set adapter = 'melhores_destinos', support_status = 'supported',
  status_reason = 'Feed RSS público. Promoções de passagens e pacotes com preço por pessoa.', alternative = null
where household_id is null and domain = 'melhoresdestinos.com.br';

update sites set adapter = 'amazon', support_status = 'partial',
  status_reason = 'Busca do site. Às vezes a Amazon pede verificação de robô e a busca falha naquela rodada.',
  alternative = 'Ofertas da Amazon também chegam via Promobit e Pelando.'
where household_id is null and domain = 'amazon.com.br';

update sites set adapter = 'mercadolivre', support_status = 'supported',
  status_reason = 'Busca via Apify, 1 vez por dia por monitoramento (custo com teto mensal).',
  alternative = 'Ofertas do Mercado Livre também chegam via Promobit e Pelando.'
where household_id is null and domain = 'mercadolivre.com.br';

update sites set adapter = 'google_flights', support_status = 'supported',
  status_reason = 'Tarifas via Apify, a cada 12 h, para monitoramentos de passagens com destino definido.', alternative = null
where household_id is null and domain = 'google.com/travel/flights';

update sites set adapter = 'google_flights', support_status = 'partial',
  status_reason = 'O site bloqueia acesso automatizado. Os voos da Azul aparecem pelo Google Flights; use "Só estas companhias: Azul".',
  alternative = 'Via Google Flights'
where household_id is null and domain = 'voeazul.com.br';

update sites set adapter = 'google_flights', support_status = 'partial',
  status_reason = 'O site bloqueia acesso automatizado. As mesmas tarifas aparecem pelo Google Flights.',
  alternative = 'Via Google Flights'
where household_id is null and domain in ('decolar.com', 'skyscanner.com.br');

update sites set adapter = 'ifood', support_status = 'partial',
  status_reason = 'O iFood não tem API pública e bloqueia acesso automatizado. Acompanhamos os cupons e promoções do iFood publicados no Promobit e no Pelando.',
  alternative = 'Via Promobit e Pelando'
where household_id is null and domain = 'ifood.com.br';

insert into source_health (source, essential, cadence_minutes) values
  ('pelando', false, 15),
  ('melhores_destinos', false, 30),
  ('amazon', false, 60),
  ('mercadolivre', false, 1440),
  ('google_flights', false, 720),
  ('ifood', false, 60)
on conflict (source) do update set cadence_minutes = excluded.cadence_minutes;
