# Achados: especificação (parte 1: banco, contrato e motor)

Um casal em Marília-SP (CEP 17500-000) configura num PWA (parte 2) o que monitorar e recebe push quando aparece um **achado de verdade**. Este repositório tem o motor que coleta, avalia e notifica 24/7 na nuvem, sem custo de hospedagem.

Relatório das fontes, plano e custos: [`docs/FASE0.md`](docs/FASE0.md). Contrato com o frontend: [`docs/CONTRACT.md`](docs/CONTRACT.md).

## 1. Arquitetura

```
Supabase (Postgres + Auth + RLS + Realtime)
  ├─ pg_cron (*/15) ──pg_net──► GitHub Actions: workflow "tick" (repo público, minutos grátis)
  │                                 └─ apps/worker (Node 22, TS)
  │                                      agendador → fontes vencidas → normalização → ofertas/histórico
  │                                      → avaliação determinística (packages/shared) → fila → Web Push (VAPID)
  ├─ RPC request_site_test ──pg_net──► workflow "site-test"
  └─ PWA (parte 2) lê views/RPCs com a anon key + JWT (RLS)
```

- **Monorepo pnpm**:
  - `packages/shared`: Zod, critérios com metadados pt-BR, normalização, score e dispatcher (funções puras);
  - `apps/worker`: o motor;
  - `supabase/`: migrations, RLS, seeds, cron;
  - `apps/web`: reservado para a parte 2;
  - `tools/push-test`: página temporária de inscrição de push (GitHub Pages).
- **Por que repositório público**: com tick de 15 min, a cobrança arredondada por job dá ≥ 2.880 min/mês, acima da franquia de US$ 12 (~2.000 min) dos repositórios privados. O código é público, mas os segredos ficam em GitHub Secrets e os dados no Supabase.
- **Por que pg_cron dispara o Actions**: o cron do GitHub atrasa até 30 min e desliga após 60 dias sem commits. Além disso, a atividade a cada 15 min impede o Supabase Free de pausar. O cron do GitHub (1x/hora) fica como reserva.
- **LLM** (`claude-haiku-5-5`): só para encartes em imagem (Fase 1), adaptador genérico, casamento ambíguo e texto livre → monitoramento. Teto mensal em `app_config.limits.anthropic_usd_month` (padrão US$ 3). Sem LLM o sistema continua funcionando; só as fontes que dependem dele param.

## 2. Tick
1. Carrega monitoramentos ativos, saúde e cadência das fontes.
2. Fonte **feed** (Promobit, Instagram) roda quando `source_health.next_due_at` venceu. Fonte **search** (Havan site, Promobit busca) roda por monitoramento quando a fonte e o monitoramento venceram. Monitoramento novo é buscado na hora, para formar a linha de base.
3. Valida com Zod (`OfferInput`) e guarda **só ofertas relevantes** para algum monitoramento (`checkQuery`), para caber nos 500 MB.
4. Agrupa o mesmo produto (EAN > marca+modelo; similaridade + LLM na Fase 2) e grava `price_history` quando o anúncio é novo, quando o preço muda ou na primeira observação do dia.
5. Avalia cada par oferta × monitoramento (`evaluateOffer`), grava `matches` e aplica o anti-spam (`alertDecision`).
6. Gera a notificação por pessoa (`decideDelivery`), despacha a fila vencida e os resumos vencidos.
7. Atualiza a saúde das fontes, com backoff exponencial em falha e aviso técnico 1x + recuperação 1x.

## 3. Avaliação (determinística)
- **Custo real** = preço + frete − cupom. O cashback fica à parte.
- **Score 0–100**:

  | Componente | Pontos | Como |
  |---|---|---|
  | desconto real | 25 | vs mediana de 30 dias; sem histórico, o "de" anunciado vale a metade |
  | distância do menor preço em 90 dias | 15 | |
  | comparação entre lojas | 10 | |
  | sinal da comunidade | 15 | temperatura, curtidas, engajamento; relatos de "preço subiu" ou "esgotou" descontam |
  | vendedor | 10 | |
  | avaliações | 10 | |
  | urgência | 5 | |
  | aderência aos critérios de preferência | 10 | |

  Dado ausente vale um valor neutro baixo. A relevância da consulta multiplica o total (0,7–1,0).
- **Desconto maquiado**: preço "de" > 1,25 × mediana, ou máximo dos 15 dias anteriores > 1,10 × mediana sem queda real. Tira 5 pontos e avisa no motivo.
- **Obrigatórios** são filtros. O limiar depende da sensibilidade (72/60/48) mais o ajuste por feedback (±15, por pessoa e por monitoramento).
- **Urgente** (só se os obrigatórios passarem): a oferta ignora o resumo e o silêncio, mas respeita o limite diário absoluto. Vale quando:
  - erro de preço: ≤ 45% da mediana (≥ 5 amostras) ou ≤ 50% do mínimo de 90 dias;
  - relâmpago com ≤ 6h e desconto real ≥ 20%;
  - ≥ 40% abaixo de uma referência confirmada.
- **Anti-spam**:
  - partida a frio da fonte (sempre silenciosa) e do monitoramento (24h; urgentes passam);
  - novo alerta só se cair ≥ 5%;
  - cool-down por monitoramento (padrão 6h);
  - dedupe entre fontes (mesmo grupo de produto ou título ≥ 80% similar).

## 4. Notificações
- Modos: instantâneo, resumo a cada N horas, resumo diário às HH:MM ou só urgentes.
- Horário silencioso: a fila sai no fim da janela. Limite diário: o excedente vai para o resumo.
- Categoria ou monitoramento silenciado: a notificação vira `suppressed` (continua no feed).
- Resumo = 1 push ("5 achados novos…") com deep link `/resumo/:id`.
- Payload enxuto (`PushPayload`, ≤ 3 KB) com `tag` e `topic` para colapsar e botões 👍/👎/abrir. No iOS só há o toque.
- Inscrição 404/410 é removida; falhas são contadas, e com 20 seguidas o dispositivo é desativado.
- Telegram opcional por pessoa (`telegram_chat_id`), desligado por padrão.

## 5. Operação
- Workflows:
  - `tick`: pg_cron a cada 15 min + reserva de hora em hora;
  - `site-test`: `workflow_dispatch`/`repository_dispatch`;
  - `backfill` e `manual` (`send-test`, `pair`): manuais;
  - `healthcheck`: diário, mede os minutos do Actions;
  - `ci` e `push-test-page`.
- Todos têm `concurrency` e `timeout-minutes`. Os ticks têm 1 nova tentativa, e as fontes têm retry com backoff e espaçamento por host.
- Logs em JSON com redação de segredos.
- Limites rígidos em `app_config.limits` (LLM, Apify, SerpApi, minutos), visíveis em `v_quotas`.
- Limpeza diária (`cleanup_old_rows`) via pg_cron.

## 6. Fases
- **Fase 1**:
  - monorepo, schema + RLS + seeds, shared (Zod + score + dispatcher), CONTRACT;
  - worker com Promobit + Havan (site + Instagram) e push VAPID;
  - pronto quando o push de teste disparado pelo Actions chega ao celular.
- **Fase 2**: Pelando, Mercado Livre (catálogo), Amazon (parcial), funil de passagens (Travelpayouts → SerpApi → fallback), Melhores Destinos, casamento de produtos com LLM nos casos ambíguos, avaliação `flight`.
- **Fase 3**: adaptador genérico com receitas + `site-test`, iFood experimental, pacotes + DIY, Gatry/Hardmob, mais views de saúde.

## 7. Testes
- `packages/shared`: normalização, critérios (JSON Schema + validação), score, anti-spam, dispatcher com relógio simulado e payload.
- `apps/worker`:
  - fixtures reais gravadas (Promobit API, busca da Havan) e mapeamento do Instagram;
  - teste de contrato Zod × migrations;
  - enxugamento do payload.
