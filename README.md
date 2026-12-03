# Achados

Motor de monitoramento de ofertas do casal: coleta, avalia e manda push só quando aparece um achado de verdade. Roda 24/7 no GitHub Actions, com Supabase como banco, a custo zero de hospedagem.

- O que e por quê: [`SPEC.md`](SPEC.md)
- Contrato para o PWA (parte 2): [`docs/CONTRACT.md`](docs/CONTRACT.md)
- Fontes, custos e plano: [`docs/FASE0.md`](docs/FASE0.md)
- Convenções: [`CLAUDE.md`](CLAUDE.md)

## Estrutura
```
packages/shared   Zod (monitoramento, critérios, oferta, preferências, payload), score, normalização, dispatcher
apps/worker       o motor (tick, fontes, avaliação, push)
supabase/         migrations (schema, RLS, views/RPCs, pg_cron, seeds)
apps/web          parte 2 (PWA): ainda vazio
tools/push-test   página temporária de inscrição de push (GitHub Pages)
```

## Configuração (uma vez)

**GitHub Secrets** (Settings → Secrets and variables → Actions):

| Secret | Obrigatório | |
|---|---|---|
| `SUPABASE_URL` | sim | |
| `SUPABASE_SERVICE_ROLE_KEY` | sim | só o worker usa |
| `VAPID_PRIVATE_KEY` | sim | gerar com `pnpm worker vapid` |
| `ANTHROPIC_API_KEY` | para o Instagram/encartes | |
| `APIFY_TOKEN` | para o Instagram | |
| `TELEGRAM_BOT_TOKEN` | não | fallback opcional |

**Variables** (públicas): `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `VAPID_PUBLIC_KEY`, `VAPID_SUBJECT` (`mailto:…`), `PUSH_TEST_URL` (URL da página de teste no GitHub Pages).

**Supabase**:
1. `pnpm exec supabase link --project-ref <ref>` e depois `pnpm exec supabase db push`.
2. Disparo do tick pelo banco: crie um PAT *fine-grained* só deste repositório, com permissão **Actions: Read and write**. No SQL editor:
   ```sql
   select vault.create_secret('<PAT>', 'github_dispatch_token');
   insert into app_config(key, value) values ('github', '{"repo":"<dono>/achados","ref":"main"}')
     on conflict (key) do update set value = excluded.value;
   ```

## Testar o push (Fase 1)
1. Actions → **manual** → `pair` (perfil `Gui`, por exemplo). O log mostra o link com o código.
2. Abra o link no celular. No iPhone, primeiro *Adicionar à Tela de Início* e depois abra pelo ícone. Toque em **Ativar notificações**.
3. Actions → **manual** → `send-test`.

## Operação
- **Pausar tudo**: `select cron.unschedule('achados-tick');` + `gh workflow disable tick`.
- **Rodar já**: `gh workflow run tick -f force=true` (ou `-f source=promobit`, `-f dry_run=true`).
- **Logs**: `gh run list -w tick`, `gh run view <id> --log`; no banco: `ticks`, `source_runs`, `v_source_health`, `v_quotas`.
- **Limites**: `update app_config set value = jsonb_set(value, '{anthropic_usd_month}', '5') where key = 'limits';`

## Desenvolvimento
```bash
pnpm install
pnpm typecheck && pnpm test
# com .env (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, VAPID_*…) exportado:
pnpm worker tick --dry-run
```
