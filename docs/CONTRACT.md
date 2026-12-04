# CONTRACT: Achados (motor ⇄ PWA)

Fonte da verdade para a **parte 2** (PWA em `apps/web`). Tudo o que o frontend lê, escreve ou recebe está aqui.
Mudou o banco ou o `packages/shared`? Atualize este arquivo no mesmo commit. O teste `apps/worker/test/contract.test.ts` quebra se Zod e banco divergirem.

- Versão do contrato: **1** (Fase 1)
- Banco: Supabase (Postgres 15+), schema `public`. Auth: Supabase Auth (e-mail).
- Fuso da casa: `America/Sao_Paulo`. Todos os `timestamptz` saem em UTC (ISO 8601).
- Dinheiro: `numeric(12,2)` em BRL. O PostgREST devolve numeric como **string** em alguns casos: converta com `Number()`.
- Tipos TS: `@achados/shared` (schemas Zod) + `packages/shared/src/db-types.ts` (gerado com `pnpm db:types`).

---

## 1. Autenticação e acesso

| Quem | Chave | Pode |
|---|---|---|
| PWA (logado) | anon key + JWT do usuário | Só o que a RLS libera (a própria casa) |
| PWA (deslogado) | anon key | Nada além de `pair_push_subscription` (página de teste) |
| Worker (GitHub Actions) | service role | Tudo. **Nunca** vai para o frontend. |

Vínculo usuário ↔ perfil: `profiles.user_id = auth.uid()`. A casa já vem criada no seed com dois perfis (`Gui` e `Esposa`, ambos admin), ainda **sem usuário**. Fluxo da parte 2:

1. Admin cria `invites` (`household_id`, `profile_id` do perfil a vincular, `email`). Lê o `code` gerado.
2. A pessoa faz login (magic link) e o PWA chama `rpc('accept_invite', { p_code })`, que devolve o `profile_id`.
3. Bootstrap do primeiro usuário: como ainda não há ninguém logado para criar convite, o primeiro convite é criado pelo worker ou no SQL editor (ver README).

Helpers SQL: `current_profile_id()`, `current_household_id()`.

---

## 2. Tabelas (o que o PWA usa)

Legenda: **R** = leitura via RLS · **W** = escrita via RLS · **RPC** = só por função · **—** = só o worker.

| Tabela | Acesso PWA | Para quê |
|---|---|---|
| `households` | R; W (admin) | nome, `default_cep` (17500-000), `timezone` |
| `profiles` | R (casa); W (o próprio) | `name`, `color`, `role` (`admin`/`member`), `user_id` |
| `invites` | R/W (admin) | convites com `code` e `expires_at` |
| `push_subscriptions` | R/W (as próprias) | dispositivos: `endpoint`, `p256dh`, `auth`, `platform`, `nickname`, `last_ok_at`, `last_error_at`, `last_error`, `failure_count`, `disabled_at`. Prefira a RPC `register_push_subscription`. |
| `categories` | R (globais + da casa); W (da casa) | árvore: `parent_id`, `slug`, `name`, `icon`, `criteria_kind`, `sort`. Globais têm `household_id = null` (não editáveis; crie da casa para personalizar). |
| `sites` | R (globais + da casa); W (da casa) | catálogo: `name`, `domain`, `category_slugs[]`, `adapter`, `support_status`, `status_reason`, `alternative`, `health`, `config`, `added_by` |
| `watches` | R/W (casa) | monitoramentos (§3) |
| `notification_prefs` | R (casa); W (a própria) | preferências (§5) |
| `offers` | R (todas) | ofertas normalizadas (§4) |
| `price_history` | R | `offer_id`, `product_group_id`, `price`, `total_cost`, `list_price`, `observed_at` |
| `product_groups` | R | mesmo produto em várias lojas: `canonical_title`, `brand`, `model`, `ean` |
| `matches` | R (casa) | oferta × monitoramento: `score`, `passed`, `urgent`, `total_cost`, `criteria_met[]`, `criteria_failed[]`, `reason`, `breakdown` |
| `notifications` | R (as próprias); feedback e abertura via RPC | `kind`, `status`, `urgent`, `title`, `body`, `url`, `image_url`, `tag`, `feedback`, `digest_id`, `deliveries` |
| `digests` | R (os próprios) | `period_start`, `period_end`, `item_count`, `sent_at` |
| `threshold_adjustments` | R (os próprios) | registro dos ajustes de limiar por feedback |
| `ticks`, `source_runs`, `source_health`, `quota_usage`, `llm_usage` | R | operação, saúde e cotas |
| `site_tests` | R (casa); criar via RPC | resultado do "Testar site" (§8) |
| `seen_items`, `app_config` | — | uso interno do worker |

### Enums
- `profile_role`: `admin | member`
- `support_status`: `supported | partial | experimental | unavailable`
- `health_status`: `ok | degraded | down | unknown`
- `sensitivity`: `conservative | balanced | aggressive`
- `notify_mode`: `instant | digest_hours | digest_daily | urgent_only`
- `notification_status`: `queued | sent | grouped | opened | failed | suppressed`
- `notification_kind`: `match | digest | system | test`
- `feedback_value`: `up | down | less` (👍 / 👎 / "menos disso")
- `offer_condition`: `new | used | refurbished | unknown`
- `site_test_status`: `queued | running | ok | partial | failed`

---

## 3. Monitoramentos (`watches`)

| Coluna | Tipo | Notas |
|---|---|---|
| `id` | uuid | |
| `household_id` | uuid | obrigatório (`current_household_id()`) |
| `owner_profile_id` | uuid? | `null` = compartilhado |
| `recipient_profile_ids` | uuid[] | quem recebe. Vazio = todos da casa. "eu / ela / ambos" vira `[eu]`, `[ela]` ou `[]`. |
| `title` | text | nome curto, mostrado nos pushes |
| `category_id`, `subcategory_id` | uuid? | o `criteria_kind` vem da subcategoria (ou da categoria) |
| `query_text` | text? | texto livre ("air fryer 4L") |
| `keywords` | text[] | todas obrigatórias. Uma entrada pode ter alternativas: `"rochedo\|tramontina"` |
| `brands_include`, `brands_exclude`, `terms_exclude` | text[] | |
| `product_url`, `ean` | text? | produto específico |
| `site_ids` | uuid[] | vazio = todas as fontes compatíveis com a categoria |
| `criteria` | jsonb | **validado pelo Zod** do `criteria_kind` (§3.1) |
| `cadence_minutes` | int ≥ 15 | frequência de busca do monitoramento |
| `sensitivity` | enum | limiar base: conservador 72, equilibrado 60, agressivo 48 |
| `priority` | 1..3 | 1 = alta |
| `threshold_adjust` | numeric ±15 | ajuste por monitoramento (todas as pessoas) |
| `cooldown_minutes` | int | padrão 360. Intervalo mínimo entre alertas não urgentes do mesmo monitoramento. |
| `active`, `paused_until` | | pausar até uma data |
| `baseline_until` | timestamptz | preenchido automaticamente (+24h). É a partida a frio: o monitoramento forma a linha de base sem alertar (exceto urgentes). |
| `last_checked_at`, `next_due_at` | | controlados pelo worker |

### 3.1 Critérios: formulário gerado do schema
```ts
import { criteriaJsonSchema, parseCriteria, CRITERIA_KINDS } from "@achados/shared";
const schema = criteriaJsonSchema("common"); // JSON Schema 2020-12
// cada propriedade traz: label, help?, unit?, group?, widget?, can_be_required?, adapters[] ("*" = todos)
parseCriteria(kind, formValues); // valide antes de gravar em watches.criteria
```
Tipos (`categories.criteria_kind`):

| kind | Usado em | Campos principais |
|---|---|---|
| `common` | Casa, Eletrônicos, Outros | `preferred_brands[]` (preferência), `avoid_brands[]`, `max_total_price`, `min_real_discount_pct`, `below_lowest_seen`, `free_shipping`, `max_delivery_days`, `store_pickup_marilia`, `min_rating`, `min_reviews`, `official_store_only`, `condition` (`new`/`used`/`any`), `require_coupon`, `require_cashback`, `min_interest_free_installments`, `required[]` |
| `flight` | Passagens aéreas | `origins` (padrão `["GRU","CGH"]`; VCP opcional), `destinations`, `round_trip`, `date_mode` (`fixed`/`flexible`), `depart_date`, `return_date`, `window_start`, `window_end`, `nights_min`, `nights_max`, `adults` (2), `children`, `infants`, `cabin`, `carry_on_bag`, `max_price_per_person` (padrão obrigatório), `max_stops`, `max_duration_hours`, `max_layover_hours`, `checked_bag`, `airlines_include/exclude`, `budget_total`, `required[]` |
| `package` | Pacotes | tudo de `flight` + `min_stars`, `board` (`room_only`…`all_inclusive`), `min_hotel_rating`, `compare_diy` |
| `hotel` | Hotéis | `destination`, `checkin`, `checkout`, `adults`, `min_stars`, `board`, `min_hotel_rating`, `max_price_per_night`, `required[]` |
| `delivery` | Delivery | `city`, `cep` (17500-000), `max_order_total`, `cuisines[]`, `restaurants[]`, `free_delivery`, `min_discount_pct`, `max_min_order`, `max_delivery_minutes`, `min_restaurant_rating`, `required[]` |
| `grocery` | Mercado | = `common` |

`required[]` lista as chaves que funcionam como **filtro** (reprovam a oferta). As demais só pesam no score. Marcas e termos excluídos ficam nas colunas do monitoramento e sempre filtram.

> Fase 1: o motor avalia `common` (e `grocery`). `flight`, `package`, `hotel` e `delivery` são validados e gravados, mas só avaliados a partir das fases 2 e 3.

---

## 4. Ofertas e achados

### `offers`
`source` (id do adaptador), `external_id`, `title`, `store`, `seller`, `seller_official`, `seller_reputation` (0..5), `url`, `canonical_url`, `image_url`, `price` (à vista), `list_price` ("de" anunciado), `shipping_cost` (`null` = desconhecido; `0` = grátis), `delivery_days`, `store_pickup`, `coupon_code`, `coupon_value`, `cashback_pct`, `installments`, `installments_interest_free`, `installment_price`, `rating`, `review_count`, `in_stock`, `condition`, `ean`, `brand`, `model`, `attributes` (jsonb), `community` (`{temperature, likes, dislikes, comments, engagement, price_up_reports, expired_reports}`), `local_store` (loja física de Marília), `flash` (relâmpago), `expires_at`, `first_seen_at`, `last_seen_at`, `last_price_change_at`, `product_group_id`.

**Custo real** = `price + shipping_cost − coupon_value` (cashback fica de fora) = `matches.total_cost`.

### `matches`
`score` 0–100, `passed`, `urgent`, `reason` (1 linha pt-BR, ex.: `R$ 299 · −32% vs mediana 30d · menor preço em 90 dias · 412° no Pelando`), `criteria_met[]`, `criteria_failed[]`, e `breakdown`:
```jsonc
{
  "real_discount": 25, "historic_low": 15, "cross_store": 4, "community": 9.3,
  "seller": 10, "reviews": 5, "urgency": 0, "criteria_fit": 7,   // componentes do score
  "refs": { "median30": 449, "samples30": 12, "min90": 399, "samples90": 30,
            "crossStoreMin": 429, "crossStoreCount": 2, "max15dBefore": 459 },
  "flags": ["preco_de_inflado" | "subiu_antes_da_promo" | "comunidade_preco_subiu" | "comunidade_esgotado"],
  "threshold": 60, "relevance": 1, "required_failed": [], "real_discount_pct": 32.1,
  "urgent_reason": null | "possível erro de preço" | "relâmpago acabando" | "≥40% abaixo da referência"
}
```
Rótulos pt-BR dos critérios: `CRITERION_LABEL` em `@achados/shared`.

---

## 5. Preferências de notificação (`notification_prefs`, 1 por perfil)

| Campo | Padrão | Notas |
|---|---|---|
| `mode` | `instant` | `instant` / `digest_hours` / `digest_daily` / `urgent_only` |
| `digest_every_hours` | 4 | resumos alinhados à meia-noite (0h, 4h, 8h…), pulando o horário silencioso |
| `digest_time` | `20:00` | resumo diário; também recebe o excedente do limite diário no modo instantâneo |
| `quiet_start` / `quiet_end` | `22:00` / `07:00` | `null` desliga. No silêncio, a fila sai no fim da janela. |
| `daily_limit` | 12 | pushes individuais por dia; o excedente vai para o resumo |
| `urgent_daily_limit` | 5 | urgentes ignoram resumo e silêncio, mas respeitam este limite absoluto |
| `muted_category_ids` | `[]` | |
| `watch_overrides` | `{}` | `{ "<watch_id>": { "mode"?, "muted"?, "threshold_adjust"? } }`. O `threshold_adjust` é ajustado pelo feedback (±15). |
| `threshold_adjust` | 0 | ajuste pessoal global |
| `telegram_chat_id` | `null` | fallback opcional (desligado se `null`) |

Regras puras e testadas: `decideDelivery`, `inQuietHours`, `nextDigestAt` em `@achados/shared` (o PWA pode usá-las para pré-visualizar).

---

## 6. Views e RPCs

Todas respeitam a RLS (`security_invoker`) salvo indicação.

| Nome | Tipo | Retorno / uso |
|---|---|---|
| `v_feed` | view | achados que passaram (`matches.passed`) + oferta + monitoramento + a notificação **minha** (`notification_id`, `notification_status`, `feedback`). Ordene por `created_at desc` ou `score desc`. Filtros úteis: `watch_id`, `category_id`, `urgent`. |
| `get_offer_detail(p_offer_id uuid)` | rpc → jsonb | `{ offer, attributes, history: [{price,total_cost,observed_at}], stats: {median_30d,min_90d,min_ever}, other_stores: [{offer_id,store,price,shipping_cost,url,last_seen_at}], matches: [...] }` |
| `get_digest(p_digest_id uuid)` | rpc → jsonb | `{ digest, items: [linhas de v_feed] }`, destino do deep link de resumo |
| `get_summary()` | rpc → jsonb | `{ active_watches, matches_24h, urgent_24h, unread, last_tick, sources_down }` |
| `v_source_health` | view | por fonte: `status`, `consecutive_failures`, `last_ok_at`, `last_error`, `runs_24h`, `ok_24h`, `new_offers_24h` |
| `v_quotas` | view | mês corrente: `provider` (`anthropic`, `apify`, `serpapi`, `github_actions`…), `units`, `limit_units`, `cost_usd`, `limit_usd`, `pct_units`, `pct_usd` |
| `submit_feedback(p_notification_id uuid, p_value feedback_value)` | rpc (definer) | grava o feedback e ajusta o limiar da pessoa naquele monitoramento: 👍 −1, 👎 +2, "menos disso" +5 (limite ±15, registrado em `threshold_adjustments`). Retorna `{ ok, watch_id, threshold_adjust }`. |
| `mark_notification_opened(p_notification_id uuid)` | rpc (definer) | chamar ao abrir o deep link com `?n=` |
| `register_push_subscription(p_endpoint, p_p256dh, p_auth, p_platform?, p_nickname?, p_user_agent?)` | rpc (definer) | upsert por `endpoint` para o perfil logado → `uuid` |
| `pair_push_subscription(p_code, p_endpoint, p_p256dh, p_auth, p_platform?, p_nickname?, p_user_agent?)` | rpc (anon) | só para a página de teste da Fase 1 (código de uso único, 2h) |
| `accept_invite(p_code text)` | rpc (definer) | vincula o usuário logado ao perfil do convite → `profile_id` |
| `request_site_test(p_url text, p_site_id uuid?)` | rpc (definer) | cria `site_tests` e dispara o workflow (§8) → `uuid`. Limite: 10 testes por hora por casa. |

Realtime: habilite no PWA para `notifications` (filtro `profile_id=eq.<meu>`), `site_tests` (por `id`) e `matches` (por `household_id`), se quiser atualização ao vivo.

---

## 7. Web Push

- **VAPID**: chave pública em `vars.VAPID_PUBLIC_KEY` do repositório (o PWA a recebe por variável de build). A privada fica só no GitHub Secrets.
- Inscrição: `pushManager.subscribe({ userVisibleOnly: true, applicationServerKey })` e depois `register_push_subscription`.
- O worker apaga as inscrições que respondem 404/410. Falhas incrementam `failure_count`; com 20 falhas seguidas, a inscrição recebe `disabled_at`.
- Opções de envio: `TTL` de 24h (urgente: 6h), `urgency` `high` para urgentes, `topic` = `tag` (o servidor de push substitui o pendente).

### Payload (JSON, ≤ 3 KB; schema `PushPayload` em `@achados/shared`)
```jsonc
{
  "v": 1,
  "title": "⚡ Air fryer Mondial 4L",            // ≤ 80
  "body": "Amazon · por R$ 299 · −32% vs mediana 30d · menor preço em 90 dias", // ≤ 240
  "url": "/achados/<match_id>?n=<notification_id>",  // deep link relativo ao PWA
  "image": "https://…",                         // opcional (Android/desktop)
  "tag": "m-<match_id>",                        // colapsa repetições; resumo usa "digest"; aviso técnico "src-<fonte>"
  "nid": "<notification_id>",                   // para feedback/abertura
  "kind": "match" | "digest" | "system" | "test",
  "urgent": false,
  "actions": [{ "action": "up", "title": "👍" }, { "action": "down", "title": "👎" }, { "action": "open", "title": "Abrir" }],
  "ts": 1764780000000
}
```
Service worker do PWA:
- `push`: `showNotification(title, { body, tag, image, data: {url, nid}, actions, requireInteraction: urgent })`.
- `notificationclick`: com `action` `up` ou `down`, chama `submit_feedback(nid, action)` com a sessão (via `clients`/fetch com o token salvo) e **não** abre. Sem ação ou com `open`, abre `url` (foca a aba existente se houver).
- **iPhone**: não há botões nem imagem. O toque abre `url`, e o feedback acontece na tela de detalhe. Push só funciona com o app instalado na Tela de Início (iOS 16.4+), e a permissão precisa ser pedida num gesto do usuário.

### Deep links (rotas que o PWA precisa ter)
| Rota | Conteúdo |
|---|---|
| `/achados/:matchId?n=:notificationId` | detalhe: `v_feed` (por `match_id`) + `get_offer_detail(offer_id)`. Com `n`, chamar `mark_notification_opened`. Botões 👍 👎 "menos disso". |
| `/resumos/:digestId` | `get_digest` |
| `/ajustes/saude` | `v_source_health` + `v_quotas` + últimos `ticks` |
| `/monitores/:watchId/editar` | edição do monitoramento |
| `/achados` | feed |

Helpers: `DeepLinks.match()`, `DeepLinks.digest()` etc. em `@achados/shared`.

---

## 8. "Testar site" (fluxo)

1. O PWA chama `rpc('request_site_test', { p_url, p_site_id? })` → `site_test_id`.
2. O banco grava `site_tests` (status `queued`) e, via `pg_net`, dispara `site-test.yml` (`workflow_dispatch`, input `site_test_id`). **O PWA não precisa de rota de servidor nem de token do GitHub.** Alternativa equivalente: `repository_dispatch` com `event_type: "site-test"` e `client_payload.site_test_id`.
3. O worker roda o adaptador e atualiza a linha:
   ```jsonc
   { "status": "ok" | "partial" | "failed",
     "preview": [ /* até 5 OfferInput normalizadas */ ],
     "fields_found": ["price", "list_price", "image_url", "rating", …],
     "criteria_supported": ["max_total_price", "free_shipping", …],
     "error": null | "motivo", "finished_at": "…" }
   ```
4. O PWA acompanha via Realtime (ou polling de 3 s) até `finished_at`.

> Fase 1: o workflow existe e responde `failed` com "Adaptador genérico chega na Fase 3."

---

## 9. Fontes (ids de adaptador)

| id | Status | Fase |
|---|---|---|
| `promobit` | suportado (API JSON pública: recentes + busca) | 1 ✅ |
| `havan_site` | suportado (HTML `data-price-*`; a Cloudflare às vezes bloqueia) | 1 ✅ |
| `havan_instagram` | suportado (Apify + visão do LLM) | 1 ✅ (depende de `APIFY_TOKEN`/`ANTHROPIC_API_KEY`) |
| `pelando` | suportado (sitemap + página SSR) | 2 |
| `mercadolivre` | parcial (só catálogo via API oficial) | 2 |
| `amazon` | parcial (agregadores + página do produto) | 2 |
| `travelpayouts`, `serpapi_flights`, `melhores_destinos` | passagens | 2 |
| `serpapi_hotels`, `generic`, `ifood` | pacotes, genérico, delivery | 3 |

A lista exibida ao usuário vem de `sites` (com `support_status`, `status_reason` e `alternative`).

---

## 10. Changelog
- **v1.2 (2026-12-04)**: novos critérios pedidos pelo design (B13): `preferred_brands`, `avoid_brands`, `infants`, `carry_on_bag`, `max_price_per_person` (substitui `budget_total` como obrigatório padrão de viagens), `city`, `max_order_total`. Grupos dos metadados renomeados para as seções do design. O motor ainda não avalia os novos campos (contrato v2, inc. 6); ele os guarda e ignora.
- **v1.1 (2026-12-03)**: deep links alinhados ao `design/flows.md` (`/achados/:id`, `/resumos/:id`, `/ajustes/saude`, `/monitores/:id/editar`).
- **v1 (2026-12-03)**: schema inicial, RLS, views/RPCs, payload do push, deep links, fluxo de teste de site.
