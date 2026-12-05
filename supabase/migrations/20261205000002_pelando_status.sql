-- O Pelando (Cloudflare) bloqueia os servidores do GitHub Actions; quando bloqueia, a rodada falha (sem contornar).
update sites set support_status = 'experimental',
  status_reason = 'Feed e busca do site. O Pelando costuma bloquear os servidores do robô; quando bloqueia, a rodada falha.',
  alternative = 'Promobit (ofertas parecidas, com sinal da comunidade).'
where household_id is null and domain = 'pelando.com.br';

update sites set
  status_reason = 'O iFood não tem API pública e bloqueia acesso automatizado. Acompanhamos as promoções do iFood publicadas no Promobit (e no Pelando, quando acessível).'
where household_id is null and domain = 'ifood.com.br';

-- A Amazon também bloqueia os servidores do GitHub Actions (503 / verificação de robô).
update sites set support_status = 'experimental',
  status_reason = 'Busca do site. A Amazon costuma bloquear os servidores do robô com verificação; quando bloqueia, a rodada falha.',
  alternative = 'Ofertas da Amazon chegam via Promobit (e Pelando).'
where household_id is null and domain = 'amazon.com.br';
