# CLAUDE.md: convenções do projeto Achados

## Antes de mexer
- Leia `SPEC.md` (o quê/por quê) e `docs/CONTRACT.md` (o que o PWA consome). Mudou o banco ou um schema do `packages/shared`? Atualize o CONTRACT **no mesmo commit** e rode `pnpm test` (o teste de contrato pega divergências).
- `apps/web` é da parte 2. Não construa UI aqui.

## Comandos
- `pnpm install`, `pnpm typecheck`, `pnpm test`
- Worker local (com `.env` exportado): `pnpm worker tick --dry-run`, `pnpm worker tick --source promobit --force`, `pnpm worker send-test`, `pnpm worker pair --profile Gui`, `pnpm worker watch-add --title "Air fryer" --query "air fryer" --category eletrodomesticos --max 400`
- Banco: `pnpm exec supabase db push` (migrations em `supabase/migrations`, nomes `YYYYMMDDHHMMSS_*.sql`, sempre idempotentes nos seeds); tipos: `pnpm db:types`.
- Actions: `gh workflow run tick -f force=true`, `gh workflow run manual -f command=send-test`, `gh run list -w tick`.

## Regras
- TypeScript estrito, ESM, imports com extensão `.ts` (executado por `tsx`, sem build).
- Lógica de negócio **pura** em `packages/shared` (score, anti-spam, dispatcher, critérios), testada com relógio simulado. O worker só faz I/O.
- Avaliação é **determinística**. O LLM nunca decide alerta; só extrai dados de imagem/HTML ou escreve justificativa. Sempre com teto (`llm.ts` → `assertBudget`) e com o sistema funcionando sem ele.
- Fontes implementam `SourceAdapter` (`apps/worker/src/sources/types.ts`). Ordem: API → dados estruturados → HTML → Playwright → LLM. Não contorne login, captcha ou paywall: se bloquear, marque a fonte como indisponível em `sites` com motivo e alternativa.
- Para cada fonte nova: fixture real gravada em `apps/worker/test/fixtures/` + teste de parsing + linha em `sites` (seed) + `source_health` + CONTRACT §9.
- Segredos só em GitHub Secrets/Supabase Vault. Repositório **público**: nada sensível no código, nos logs (o `log.ts` redige) ou nas fixtures.
- Textos ao usuário em pt-BR. Código, commits e identificadores em inglês.
- Commits: mensagem em inglês, ≤ 40 caracteres.
- Custos: tudo que gasta (LLM, Apify, SerpApi) passa por `quota.ts`, e os limites ficam em `app_config.limits`.

## Pegadinhas conhecidas
- Upsert em lote no supabase-js: uma coluna ausente numa linha vira `null` nas outras. Sempre envie as mesmas chaves.
- `numeric` do Postgres chega como string: converta com `Number()`.
- `time` chega como `HH:MM:SS`; o dispatcher normaliza para `HH:MM`.
- Promobit: `offer_price_type` diferente de `NORMAL` (cupom, "a partir de") não é preço de produto. Na Fase 1, essas ofertas são ignoradas.
- iOS: push sem botões e sem imagem, e só com o app na Tela de Início.

## App web (`apps/web`, parte 2)
- Fonte da verdade visual: `design/` (tokens → aparência; screens → layout/microcopy/estados; flows → navegação; components → contratos). Plano e decisões: `docs/PLANO-WEB.md`.
- Tokens: **nunca** edite `src/styles/tokens.css`; ele é gerado de `design/tokens.json` (`pnpm --filter @achados/web tokens`, roda sozinho antes de dev/build). O teste `tokens.test.ts` confere se está em dia e o contraste AA dos pares de cor.
- Regra de contraste: sobre `surface-selected`, texto só em `text-primary`/`text-secondary` (`text-tertiary` dá 4,29:1 no claro).
- Componentes em `src/components/{primitives,patterns,domain,layout}`. Componentes que recebem ícones (funções) por props não podem ter `"use client"` se forem usados por Server Components.
- Dialogs/sheets controlados devolvem o foco a quem abriu (`useReturnFocus` em `overlays.tsx`).
- Dinheiro na UI em centavos inteiros (`lib/money.ts`); desconhecido = `null`. Datas em `lib/dates.ts` (America/Sao_Paulo).
- Comandos: `pnpm --filter @achados/web dev | build | test | e2e`. E2E roda contra o build (`next start`, porta 3100) nos perfis iPhone, Pixel e 360px, com axe (WCAG 2.2 AA) em claro e escuro.
- Páginas ainda não implementadas usam `<Placeholder increment={n} />`. Nunca simule funcionalidade que não existe.
- Dados: `NEXT_PUBLIC_DATA_SOURCE=supabase` só na produção da Vercel; local, CI e prévias usam o mock. Serviços reais em `src/services/supabase` (mapeamento puro em `mappers.ts`). Integração real (opt-in, cria e apaga uma casa temporária): `INTEGRATION=1 NEXT_PUBLIC_SUPABASE_URL=… NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=… SUPABASE_SECRET_KEY=… pnpm --filter @achados/web exec vitest run test/supabase.integration.test.ts`. Com `DISPATCH=1`, também dispara um teste de site real no GitHub Actions (até ~10 min).
- E2E de produção (opt-in, casa temporária, sessão real, apaga tudo): mesmas variáveis + `E2E_BASE_URL=https://achados-rho.vercel.app pnpm --filter @achados/web e2e producao --project=pixel`.
- Rotas do servidor em `src/app/api/*` agem como a pessoa (`asUser`, RLS vale); a chave secreta (`admin()`) só para passagem de sessão e custo da IA.
- PostgREST roda com `pg_safeupdate`: `delete`/`update` sem `where` falham quando a função é chamada pela API (pelo SQL direto passam). Use `where true` em tabelas temporárias.
