# CLAUDE.md: convenções do projeto Achados

## Antes de mexer
- Leia `SPEC.md` (o quê/por quê) e `docs/CONTRACT.md` (o que o PWA consome). Mudou o banco ou um schema do `packages/shared`? Atualize o CONTRACT **no mesmo commit** e rode `pnpm test` (o teste de contrato pega divergências).
- `apps/web` é da parte 2. Não construa UI aqui.

## Comandos
- `pnpm install`, `pnpm typecheck`, `pnpm test`
- Worker local (com `.env` exportado): `pnpm worker tick --dry-run`, `pnpm worker tick --source promobit --force`, `pnpm worker send-test`, `pnpm worker pair --profile Gui`, `pnpm worker watch-add --title "Air fryer" --query "air fryer" --category eletroportateis --max 400`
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
