# Achados: Fase 0 (relatório de fontes, plano e custos)

Data: 2026-12-03. Testes HTTP feitos de um IP residencial brasileiro. Os do Actions (datacenter nos EUA) podem dar resultado diferente, por isso toda fonte é revalidada na nuvem durante a sua fase. A Havan já foi validada no Actions hoje, pelo repositório `havan-panelas-monitor`.

## 1. Infraestrutura

| Item | Situação atual (verificada) | Impacto no projeto |
|---|---|---|
| GitHub Actions | Repositório público: grátis e sem limite. Repositório privado (plano Free): a franquia virou **US$ 12/mês**, o que dá 2.000 min de Linux. **Cada job é cobrado arredondando para cima, por minuto.** | Um tick a cada 15 min dá 2.880 jobs/mês, ou seja **≥ 2.880 min** mesmo que cada tick dure 20 s. **Não cabe em repositório privado.** |
| Cron do GitHub | Atrasa de 5 a 30 min em horário de pico. Workflows `schedule` em repositório público são desligados após 60 dias sem commits. | Proposta: o **Supabase pg_cron + pg_net** dispara `workflow_dispatch` a cada 15 min. É pontual, não sofre o desligamento de 60 dias e ainda mantém o Supabase ativo. O cron do GitHub fica como reserva, a cada hora, com `concurrency` evitando execuções duplicadas. |
| Supabase Free | 2 projetos ativos, 500 MB de banco, 5 GB de egress. Pausa após 7 dias com pouca atividade. | O tick grava a cada 15 min, então não pausa. O `voos-monitor` já ocupa 1 projeto. **Preciso saber se existe vaga.** |
| Web Push | Android/Chrome: imagem e botões de ação funcionam. iPhone: só com o app na Tela de Início (iOS 16.4+), **sem botões e sem imagem**, e o toque abre o app. | O payload terá `actions` (ignorado no iOS) e `url` de deep link. O feedback no iPhone acontece na tela de detalhe. |
| Claude Haiku 5.5 | US$ 0,10 por MTok de entrada e US$ 0,50 por MTok de saída (prompts < 100k). Acima disso o preço sobe 5×. | Cada chamada fica abaixo de 100k tokens (HTML limpo, imagem reduzida). |

## 2. Fontes

Legenda: ✅ suportado · 🟡 parcial · 🧪 experimental · ⛔ indisponível

| # | Fonte | Acesso verificado | Limites e custo | Risco de bloqueio | Status planejado |
|---|---|---|---|---|---|
| 1 | **Promobit** | Sem API nem RSS (`/rss` dá 404). A página traz `__NEXT_DATA__` com JSON completo das ofertas: `offerPrice`, `offerOldPrice`, `offerCoupon`, `offerLikes`, `offerComments`, `offerEngagementScore`, loja e categoria. O `robots.txt` permite. | Grátis. 1 requisição por listagem. | Baixo a médio | ✅ **1º agregador** (Fase 1) |
| 2 | **Pelando** | Sem API nem RSS (`/api/graphql` dá 410). Tem o sitemap `sitemaps/promotions_recent.xml` (cerca de 1.100 URLs, atualizado continuamente). A página de cada oferta é SSR: preço no `og:title`, loja no `og:description` e temperatura em `data-temperature-level` (ex.: 33°). O `robots.txt` permite `/`. | Grátis. 1 requisição por oferta nova. Só busco URLs novas cujo slug casa com algum monitoramento, com cache. | Médio | ✅ via HTML (Fase 1, logo depois do Promobit) |
| 3 | Gatry | É uma SPA. A home não traz dados no HTML e `/rss` devolve HTML. | — | ? | 🧪 investigar a API da SPA (Fase 3) |
| 4 | Hardmob Promoções | O fórum responde 200 com HTML. | Grátis | Baixo | 🧪 opcional (Fase 3) |
| 5 | **Havan (site)** | A busca `catalogsearch/result?q=` traz `data-price-amount` e JSON-LD. **Funcionou no Actions hoje** (`havan-panelas-monitor`, 4 páginas, 130 itens). A Cloudflare já bloqueou antes, de forma intermitente. | Grátis | Médio | ✅ Fase 1 (se bloquear, a fonte é marcada como degradada e o Instagram segue) |
| 6 | **Havan (Instagram @havanmariliaoficial)** | Apify `apify/instagram-scraper` + visão do Haiku. O repositório antigo tem o código, mas **está sem os segredos `APIFY_TOKEN`/`ANTHROPIC_API_KEY`**. | Apify Free: US$ 5/mês em créditos. O ator custa cerca de US$ 1,50 a 2,70 por 1.000 resultados. Uns 150 posts/mês dão **≈ US$ 0,40** (cabe no grátis). Visão: ≈ US$ 0,0005 por encarte. | Baixo (o Apify absorve) | ✅ Fase 1 |
| 7 | **Amazon** | A PA-API 5 foi descontinuada em 2026 e substituída pela **Creators API** (OAuth 2.0). Segundo fontes de terceiros, ela exige conta de Associados aprovada e **≥ 10 vendas qualificadas nos últimos 30 dias**, senão o acesso é pausado. A página de busca devolveu uma página de verificação de bot. | — | Alto para busca | 🟡 **parcial**: ofertas via agregadores + página do produto para URLs específicas (JSON-LD/HTML, cache de 6 h). A Creators API entra se um dia vocês tiverem a conta elegível. |
| 8 | **Mercado Livre** | `/sites/MLB/search` dá **403 mesmo com token** (amplamente relatado em 2026; aparentemente exige programa de parceiros). `/products/search` (catálogo) e `/products/{id}/items` funcionam com token `client_credentials`. Sem token, dá 429. `lista.mercadolivre.com.br` redireciona para `account-verification`. | Grátis. Exige um app em developers.mercadolivre.com.br. | Baixo via API | 🟡 **parcial**: catálogo pela API oficial. Anúncios fora do catálogo chegam via agregadores. (Fase 2) |
| 9 | **iFood** | Sem API pública. A home responde **403** a HTTP simples. | Playwright no Actions | Alto | 🧪 Playwright com endereço fixo (Fase 3). Se bloquear: ⛔ com o motivo, e os cupons de iFood continuam vindo dos agregadores. |
| 10 | Travelpayouts (Aviasales Data API) | Ativa. `prices_for_dates` traz preços em cache de até 48 h, com limite de 600 req/min. Precisa de token de afiliado. | Grátis | Baixo | ✅ varredura (Fase 2). Nunca alerta sozinha. |
| 11 | SerpApi Google Flights | Ativa, com `price_insights` (`price_level`, `typical_price_range`). | **Free: 250 buscas/mês, 50/h.** Ida e volta com link de compra pode custar até 3 buscas. | Baixo | ✅ confirmação ao vivo (Fase 2), com cota controlada pelo agendador |
| 12 | Google Flights não oficial (`fast-flights`/sucessores) | Engenharia reversa. Quebra quando o Google muda. | Grátis | Médio | 🧪 fallback (Fase 2) |
| 13 | Melhores Destinos | **RSS OK** (`/feed`, `application/rss+xml`). | Grátis | Baixo | ✅ Fase 2 |
| 14 | Passagens Imperdíveis | `/feed` e `/rss` dão 404. | — | ? | 🧪 HTML best effort (Fase 2/3) |
| 15 | Decolar / Azul / Skyscanner | Decolar **403**, Azul **403**. Skyscanner responde 200, mas é renderizado em JS e os termos proíbem automação. | — | Alto | 🟡 "parcial: via Google Flights" no catálogo |
| 16 | CVC | Responde 200 (página pesada em JS). | Playwright | Médio | 🧪 pacotes best effort (Fase 3), sempre comparados com o pacote DIY |
| 17 | Hotéis para o pacote DIY | SerpApi Google Hotels (gasta da mesma cota de 250). | — | Baixo | Fase 3 |

Regra geral: nada de contornar login, captcha ou paywall. Se uma fonte bloquear, ela vira ⛔ com motivo e alternativa no catálogo `sites`.

## 3. Estimativa de minutos (repositório público ⇒ custo zero, mas medido mesmo assim)

| Workflow | Frequência | Duração estimada | min/mês (cobrança arredondada) |
|---|---|---|---|
| tick leve (agendador + agregadores + despacho) | 96/dia | 0,5 a 1 min (`pnpm` com cache, sem Playwright) | ~2.900 |
| tick com fontes pesadas (Havan site, Instagram, ML) | ~12/dia dentro dos ticks | +1 a 2 min | ~700 |
| Playwright (iFood, CVC) | 4/dia | 3 a 4 min | ~450 |
| healthcheck | 1/dia | 1 min | 30 |
| site-test / backfill | sob demanda | 2 a 5 min | ~50 |
| **Total** | | | **≈ 4.100 min/mês** |

Comparação pedida:
- **Repositório privado com ticks de 15 min:** inviável (≈ 4.100 contra 2.000 min, ou ~US$ 13/mês de excedente a US$ 0,006/min).
- **Repositório privado com ticks de 30 min e Playwright 2×/dia:** ≈ 1.900 min. Cabe no limite, mas sem folga.
- **Fontes leves em Supabase Edge Functions + pg_cron:** viável para Promobit/RSS, mas divide o worker em dois runtimes. Mais complexidade, ganho pequeno.
- **Recomendado: repositório público só com o código** (sem segredos, dados no Supabase, como o `voos-monitor` já faz). Custo de minutos: US$ 0.

## 4. Custos mensais esperados

| Item | Estimativa | Teto rígido |
|---|---|---|
| GitHub Actions (público) | US$ 0 | — |
| Supabase Free | US$ 0 | — |
| Claude Haiku 5.5 (encartes, adaptador genérico, casos ambíguos, texto→monitoramento) | US$ 0,10 a 0,60 | US$ 3 (configurável). Ao atingir, o sistema degrada para regras puras. |
| Apify (Instagram) | US$ 0,40, dentro dos créditos grátis | US$ 4,50 (margem dentro dos US$ 5) |
| SerpApi | US$ 0 (Free) | 250 buscas/mês, com 20% reservados para confirmar alertas |
| Travelpayouts / ML / Web Push | US$ 0 | — |
| **Total** | **≈ US$ 0 a 1/mês** | |

## 5. Plano por fase (resumo)

- **Fase 1:**
  - Monorepo pnpm (`packages/shared`, `apps/worker`, `supabase/`, `apps/web` vazio).
  - Schema completo + RLS + seeds; Zod de critérios com metadados pt-BR; score + normalização; CONTRACT.md.
  - Worker com agendador, **Promobit + Havan (site + Instagram)** e push VAPID.
  - Disparo via pg_cron → `workflow_dispatch`.
  - Pronto quando um push de teste disparado pelo Actions chegar ao celular.
- **Fase 2:**
  - Pelando; Mercado Livre (catálogo); Amazon (parcial); funil de passagens (Travelpayouts → SerpApi → fallback); Melhores Destinos.
  - Dispatcher completo (resumos, silêncio, limites, urgentes) e feedback 👍/👎.
- **Fase 3:**
  - Adaptador genérico com receitas + workflow `site-test`; iFood experimental; pacotes + DIY; Gatry/Hardmob.
  - Views de saúde e cotas.
- **Testes:**
  - Unitários: score, normalização, critérios, dispatcher com relógio simulado.
  - Fixtures gravadas por fonte (HTML/JSON reais deste relatório).
  - Teste de contrato: Zod × tipos gerados do Supabase.

## 6. O que vou precisar de vocês (só logins e chaves)

| Quando | O quê |
|---|---|
| Fase 1 | Token de acesso do Supabase (CLI) ou criação do projeto; `APIFY_TOKEN`; `ANTHROPIC_API_KEY`; abrir o PWA de teste no celular para gerar a inscrição de push |
| Fase 2 | App do Mercado Livre (client id/secret); token Travelpayouts; chave SerpApi (o `voos-monitor` já usa uma, então a cota de 250 seria **compartilhada** se for a mesma conta) |

## Fontes consultadas

- [GitHub: mudanças de preço do Actions 2026](https://resources.github.com/actions/2026-pricing-changes-for-github-actions/) · [RunsOn: franquia em US$](https://runs-on.com/github-actions/pricing/) · [cicdcalculator](https://cicdcalculator.com/github-actions-free-tier)
- [Supabase: pausa de projetos](https://supabase.com/docs/guides/platform/free-project-pausing) · [Supabase pricing](https://www.supabase.com/pricing)
- [Amazon: descontinuação da PA-API 5](https://affiliate-program.amazon.com/creatorsapi/docs/en-us/paapiv5-deprecation) · [Migração para a Creators API](https://affiliate-program.amazon.com/creatorsapi/docs/en-us/migrating-to-creatorsapi-from-paapi)
- [Reclame Aqui: 403 em /sites/MLB/search](https://www.reclameaqui.com.br/mercado-livre/bloqueio-do-endpoint-de-busca-publica-forbidden-na-api-do-mercado-livre_yi5DSFwTKmoXaNgP/) · [Issue: bloqueio do endpoint](https://github.com/RafaPato/Loja-Pato-Stuido-3d/issues/5) · [PR usando /products/search](https://github.com/flavianoct/achadinhos/pull/14)
- [SerpApi pricing](https://serpapi.com/pricing) · [Google Flights Price Insights](https://serpapi.com/google-flights-price-insights)
- [Travelpayouts Data API](https://support.travelpayouts.com/hc/en-us/articles/203956163) · [Limites](https://support.travelpayouts.com/hc/en-us/articles/4402565416594)
- [Apify pricing](https://apify.com/pricing) · [Instagram Scraper pricing](https://apify.com/apify/instagram-scraper/pricing)
- [Preço do Claude Haiku 5.5](https://platform.claude.com/docs/en/about-claude/pricing)
- [OneSignal: Web Push no iOS](https://documentation.onesignal.com/docs/en/web-push-for-ios) · [PWA push no iOS em 2026](https://webscraft.org/en/blog/pwa-pushspovischennya-na-ios-u-2026-scho-realno-pratsyuye)
