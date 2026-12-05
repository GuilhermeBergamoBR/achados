# CONTRACT: Achados (motor ⇄ PWA)

Fonte da verdade para a **parte 2** (PWA em `apps/web`). Tudo o que o frontend lê, escreve ou recebe está aqui.
Mudou o banco ou o `packages/shared`? Atualize este arquivo no mesmo commit. O teste `apps/worker/test/contract.test.ts` quebra se Zod e banco divergirem.

- Versão do contrato: **2** (PWA do design)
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
| `description` | text? | v2. Texto livre que a pessoa escreveu no assistente. |
| `frequency` | text | v2. `instant` / `interval` / `daily` / `urgent_only`. Combina com a frequência da pessoa: **vale a mais restritiva** (`decideDelivery`). |
| `interval_hours` | 2/4/6/12? | v2. Para `interval`. |
| `daily_time` | time? | v2. Para `daily` (vazio = horário de resumo da pessoa). |
| `daily_limit` | int? | v2. Máximo de avisos individuais deste monitoramento por pessoa por dia; o excedente vai para o resumo. |
| `archived_at` | timestamptz? | v2. Arquivado: o worker ignora, os achados ficam no histórico. |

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

v2: `criteria_results` (jsonb), gerado por `buildCriteriaResults` em `@achados/shared`. Obrigatórios primeiro:
```jsonc
[{ "key": "max_total_price", "label": "Preço máximo total", "expected": "R$ 350", "observed": "R$ 289,90",
   "result": "passed" | "failed" | "unknown" | "unsupported" | "not_applicable", "required": true }]
```
`unsupported` = critério definido que o motor ainda não avalia (nunca conta como cumprido).

### `match_feedback` (v2, pessoal)
`match_id`, `profile_id`, `value` (`like` / `dislike` / `null`), `less_reason` (`not_interested` / `still_expensive` / `other_brand` / `other_stores` / `too_similar`). Leitura só do próprio; escrita via `set_match_feedback`.

---

## 5. Preferências de notificação (`notification_prefs`, 1 por perfil)

| Campo | Padrão | Notas |
|---|---|---|
| `mode` | `instant` | `instant` / `digest_hours` / `digest_daily` / `urgent_only` |
| `digest_every_hours` | 4 | resumos alinhados à meia-noite (0h, 4h, 8h…), pulando o horário silencioso |
| `digest_time` | `20:00` | resumo diário; também recebe o excedente do limite diário no modo instantâneo |
| `enabled` | `true` | v2. Desligado = achados só no app (nada é enviado). |
| `quiet_enabled` | `true` | v2. Liga/desliga a janela sem perder os horários. |
| `quiet_start` / `quiet_end` | `22:00` / `08:00` | No silêncio, a fila sai no fim da janela. |
| `allow_urgent_in_quiet` | `false` | v2 (decisão 1). Só com opt-in um urgente fura o silêncio. |
| `lockscreen_details` | `true` | v2. `false` = push genérico ("Você tem um novo achado"), sem imagem. |
| `daily_limit` | 5 | v2: `null` = sem limite. Conta **mensagens despachadas** no dia (individuais, urgentes e resumos; cada resumo = 1). O excedente vai para o resumo. |
| `urgent_daily_limit` | 5 | urgentes ignoram a frequência, mas respeitam este limite e o diário |
| `muted_category_ids` | `[]` | |
| `watch_overrides` | `{}` | `{ "<watch_id>": { "mode"?, "muted"?, "threshold_adjust"? } }`. O `threshold_adjust` é ajustado pelo feedback (±15). |
| `threshold_adjust` | 0 | ajuste pessoal global |
| `telegram_chat_id` | `null` | fallback opcional (desligado se `null`) |

Cada item agrupado tem `notifications.digest_due_at` (v2): o resumo sai quando o primeiro item vence.

Regras puras e testadas: `decideDelivery`, `digestDueAt`, `mostRestrictive`, `inQuietHours`, `nextDigestAt` em `@achados/shared` (o PWA pode usá-las para pré-visualizar).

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
| `accept_invite(p_code text)` | rpc (definer) | vincula o usuário logado ao perfil do convite → `profile_id`. v2: o e-mail logado precisa ser o convidado (`WRONG_EMAIL`). |
| `bootstrap_household(p_name?, p_code?)` | rpc (definer) | v2.1. Primeiro login: assume o perfil admin livre se o e-mail estiver em `app_config.allowed_emails` **ou** se `p_code` bater com `app_config.bootstrap_code_sha256` (SHA-256 do código, configurado fora do repositório). Senão `NOT_ALLOWED`. Idempotente → `profile_id`. |
| `get_invite(p_code)` | rpc (definer) | v2.1. Para a tela de aceite: `{ valid, household_name, inviter_name, email_matches, already_member }`. |
| `create_login_transfer()` | rpc (definer) | v2.1. Quem está logado no navegador gera um código de 8 caracteres (10 min, uso único) para entrar no app instalado (iPhone: Safari e app não compartilham sessão). |
| `consume_login_transfer(p_code)` | rpc | v2.1. **Só service_role** (rota `/api/auth/passagem`): troca o código pelo usuário; a rota devolve um `token_hash` de uso único e o app conclui com `verifyOtp`. |
| `create_invite(p_email)` / `cancel_invite()` | rpc (definer) | v2. Até 2 membros (`HOUSEHOLD_FULL`). Devolve o código do link `/convite/[code]`. Pendente visível em `v_pending_invite`. |
| `partner_device_count()` | rpc (definer) | v2. Só a contagem de aparelhos da outra pessoa. |
| `mark_all_notifications_read()` | rpc (definer) | v2 → quantas marcou. |
| `set_match_feedback(p_match_id, p_value, p_less_reason?)` | rpc (definer) | v2. 👍 −1, 👎 +2, "menos disso" +5 no limiar pessoal do monitoramento; trocar/limpar desfaz o anterior. |
| `mute_watch_for_me(p_watch_id, p_muted)` | rpc (definer) | v2. `watch_overrides.<id>.muted` só da pessoa. |
| `delete_category(p_id, p_move_to?)` | rpc | v2. Com monitoramentos dependentes exige `p_move_to` (hint `HAS_DEPENDENTS`) e move antes de excluir. |
| `request_source_check(p_source)` | rpc (definer) | v2. "Verificar novamente": no máximo 1 a cada 5 min por fonte (`RATE_LIMITED`). |
| `request_site_test(p_url text, p_site_id uuid?)` | rpc (definer) | cria `site_tests` e dispara o workflow (§8) → `uuid`. Limite: 10 testes por hora por casa. |

Realtime (v2.1: `matches`, `notifications` e `site_tests` estão na publicação `supabase_realtime`): habilite no PWA para `notifications` (filtro `profile_id=eq.<meu>`), `site_tests` (por `id`) e `matches` (por `household_id`), se quiser atualização ao vivo.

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
     "stage": "validating_url" | "connecting" | "detecting_offers" | "building_preview" | "complete" | "failed",   // v2
     "preview": [ /* até 5 OfferInput normalizadas */ ],
     "fields_found": ["price", "list_price", "image_url", "rating", …],
     "criteria_supported": ["max_total_price", "free_shipping", …],
     "error": null | "motivo", "finished_at": "…" }
   ```
4. O PWA acompanha via Realtime (ou polling de 3 s) até `finished_at`.

> Hoje o workflow existe e responde `failed` com "Ainda não conseguimos testar sites novos." (adaptador genérico: fase 3 do motor).

---

## 9. Fontes (ids de adaptador)

| id | Status | Fase |
|---|---|---|
| `promobit` | suportado (API JSON pública: recentes + busca + lista por loja) | 1 ✅ |
| `havan_site` | suportado (HTML `data-price-*`; a Cloudflare às vezes bloqueia) | 1 ✅ |
| `havan_instagram` | suportado (Apify + visão do LLM) | 1 ✅ (depende de `APIFY_TOKEN`/`ANTHROPIC_API_KEY`) |
| `pelando` | experimental (props Astro de `/recentes` e `/busca/<termo>`; a Cloudflare bloqueia os IPs do GitHub Actions, sem contornar) | 2 ✅ |
| `melhores_destinos` | suportado (RSS; preço "a partir de" por pessoa, `attributes.price_basis = "per_person"`) | 2 ✅ |
| `amazon` | experimental (busca do site; bloqueia os IPs do GitHub Actions com 503/verificação, sem contornar) | 2 ✅ |
| `mercadolivre` | suportado (Apify `riseandcode~apify-mercadolivre-search`, 1×/dia por monitoramento) | 2 ✅ (depende de `APIFY_TOKEN`) |
| `google_flights` | suportado (Apify `lergassy~google-flights-scraper`, 12 h, monitoramentos de voo com destino). Também atende os sites Azul, Decolar e Skyscanner (`partial`) | 2 ✅ (depende de `APIFY_TOKEN`) |
| `ifood` | parcial (promoções do iFood no Promobit e no Pelando; mantém a fonte original) | 2 ✅ |
| `travelpayouts`, `serpapi_flights`, `serpapi_hotels`, `generic` | não implementados | 3 |

v2.3: todos os sites do catálogo têm adaptador. Ofertas do Google Flights trazem `attributes.flight` (`origin`, `destination`, `depart_date`, `return_date`, `passengers`, `stops`, `duration_min`, `max_layover_min`, `airlines`, `airline_codes`, `cabin`); o preço é o **total** para todos os passageiros.

A lista exibida ao usuário vem de `sites` (com `support_status`, `status_reason` e `alternative`).

---

## 10. Changelog
- **v2.3 (2026-12-05)**: novas fontes (tabela §9) e id `google_flights` em `ADAPTER_IDS`. O motor avalia critérios de voo/pacote (`max_price_per_person` = total ÷ passageiros ou preço por pessoa editorial, `budget_total`, rota, datas/janela, noites, passageiros, cabine, `max_stops`, `max_duration_hours`, `max_layover_hours`, `airlines_include`/`airlines_exclude`; sem dados do voo = `unknown`) e de delivery (`max_order_total`, `free_delivery`, `min_discount_pct`). Voo cotado só é relevante para monitoramentos de voo da mesma rota. Critérios de hotel seguem `unsupported`.
- **v2.2 (2026-12-05)**: o motor passa a avaliar `preferred_brands` (marca da oferta ou título; sem marca = `unknown`; obrigatória só se estiver em `required`) e `avoid_brands` (marca confirmada = descarta sempre, mesmo fora de `required`; marca desconhecida não bloqueia). `criteria_results.observed` mostra a marca. Critérios de viagem e delivery seguem `unsupported` até existirem fontes desses tipos.
- **v2.1 (2026-12-04)**: acesso do PWA. `bootstrap_household` aceita código de acesso; `get_invite`; passagem de sessão (`login_transfers`, `create_login_transfer`, `consume_login_transfer`); Realtime em `matches`/`notifications`/`site_tests`; correção do `copy_category_tree` sob `pg_safeupdate`.
- **v2 (2026-12-04)**: contrato do PWA do design. Categorias por casa (8 raízes do design, ícones Lucide, `delete_category`); frequência, limite e arquivamento por monitoramento; preferências `enabled`/`quiet_enabled`/`allow_urgent_in_quiet`/`lockscreen_details`, padrões 5/dia e silêncio 22–08, limite contando resumos; `matches.criteria_results`; `match_feedback`; `digest_due_at` por item; convites com e-mail e limite de 2; `site_tests.stage`; catálogo de fontes com o estado real.
- **v1.2 (2026-12-04)**: novos critérios pedidos pelo design (B13): `preferred_brands`, `avoid_brands`, `infants`, `carry_on_bag`, `max_price_per_person` (substitui `budget_total` como obrigatório padrão de viagens), `city`, `max_order_total`. Grupos dos metadados renomeados para as seções do design. O motor ainda não avalia os novos campos (contrato v2, inc. 6); ele os guarda e ignora.
- **v1.1 (2026-12-03)**: deep links alinhados ao `design/flows.md` (`/achados/:id`, `/resumos/:id`, `/ajustes/saude`, `/monitores/:id/editar`).
- **v1 (2026-12-03)**: schema inicial, RLS, views/RPCs, payload do push, deep links, fluxo de teste de site.
