# Achados: proposta de arquitetura do PWA (`apps/web`) e plano incremental

Base: pacote `design/` (DESIGN, tokens, components, flows, screens, protótipo, mockups) + o motor já construído (`supabase/`, `packages/shared`, `apps/worker`, `docs/CONTRACT.md` v1).
Precedência seguida: tokens → aparência; screens → layout, microcopy e estados; flows → navegação e regras; components → contratos. Protótipo e mockups são só referência.

---

## 1. Análise: inconsistências e lacunas

### 1.1 Dentro do próprio pacote de design
| # | Ponto | Encaminhamento |
|---|---|---|
| D1 | Mockups com divergências: preço normal riscado (offer-detail), "Ótimo desconto" usando o desconto **anunciado** como evidência, navegação com 4 itens (sem o "+"), score em destaque, gráfico ilustrativo | Seguir `screens.md`: nunca riscar, desconto anunciado só como informação secundária, 5 slots, score neutro |
| D2 | `components.md` define `Frequency = instant\|interval\|daily\|urgent_only`; a tela 11 (ajustes pessoais) usa outra escala ("Conforme cada monitoramento / no máx. a cada 2h / 4h / resumo diário / só urgentes") | Dois níveis: **frequência do monitor** (wizard, etapa 6) + **teto pessoal** (tela 11). Vale o mais restritivo, como o flows §9 já diz |
| D3 | Quiet hours padrão 22:00–**08:00** (tela 11, protótipo) × texto da etapa 6 "de 22h às 8h" (ok) × motor atual 22:00–**07:00** | Adotar 22:00–08:00 |
| D4 | Etapa 2 (subcategorias de Casa) × tela 10 (árvore de categorias) listam conjuntos diferentes (Decoração/Outros × Limpeza…) | Usar a árvore da tela 10 como seed, com "Decoração" incluída |
| D5 | `HealthStatusRow` "Com atraso" / "Falha temporária" × `SourceHealth` (`healthy/delayed/failing/quota_exceeded/unknown`) | Mapear (§3) |
| D6 | O protótipo carrega Tailwind e fontes por CDN e tem JS imperativo | Não reaproveitar código; só comportamento e visual |
| D7 | Não há especificação de Privacidade, Termos e "Sobre" (citados na tela 15 e no login) | Páginas simples na Inc. 5 (texto a revisar por vocês) |
| D8 | "Até dois membros por casa" é decisão proposta | Implementar com limite configurável (2) |
| D9 | **Contraste** (achado pelo teste automático): `text-tertiary` sobre `surface-selected` no tema claro = 4,29:1 (< 4,5 AA) | Regra de uso: sobre `surface-selected` só `text-primary`/`text-secondary` (5,12:1). O token não foi alterado; se quiser, escurecer `text-tertiary` para ~#55675D resolve na origem |

### 1.2 Design × motor já implementado (contrato v1)
| # | Lacuna | Mudança proposta no backend (contrato **v2**) |
|---|---|---|
| B1 | **Categorias**: design tem 8 raízes (Casa, Viagens, Comida, Eletrônicos, Moda, Lazer, Saúde, Outros) e outras subcategorias; o seed atual tem 5 raízes | Migration reorganizando o seed para a árvore do design, mantendo `criteria_kind` (Produtos→`common`, Passagens→`flight`, Hotéis→`hotel`, Pacotes→`package`, Delivery→`delivery`, Mercado→`grocery`) |
| B2 | **Frequência por monitor** (instant / resumo a cada 2–12h / diário HH:MM / só urgentes + limite diário do monitor) não existe; hoje só há o modo pessoal | Colunas em `watches`: `frequency`, `interval_hours`, `daily_time`, `daily_limit`; dispatcher combina monitor × pessoa (vale o mais restritivo) |
| B3 | **Urgentes no horário silencioso**: design = exceção **opt-in** (padrão desligado); motor atual = urgente sempre fura o silêncio | `notification_prefs.allow_urgent_in_quiet boolean default false` + ajuste em `decideDelivery` (**decisão sua, ver §5**) |
| B4 | **Limite diário**: padrão 5 e "resumo conta como 1 aviso" (design) × padrão 12 e resumos fora da contagem (motor) | Padrão 5; resumos contam 1 |
| B5 | **Privacidade na tela de bloqueio** ("Você tem um novo achado") | `notification_prefs.lockscreen_details boolean default true`; payload genérico quando falso |
| B6 | **Resultado por critério** com valor esperado × observado e 5 estados (`passed/failed/unknown/unsupported/not_applicable`); o motor guarda só listas `met/failed` | `matches.criteria_results jsonb` `[{key, label, expected, observed, result, required}]`, gerado por `evaluateOffer` |
| B7 | **Score em 4 grupos** (Economia, Preferências, Confiabilidade, Atualidade) × 8 componentes do motor | Agrupar na apresentação: Economia = desconto real + menor histórico + entre lojas; Preferências = critérios; Confiabilidade = vendedor + avaliações + comunidade; Atualidade = urgência/recência. Pesos rotulados como propostos |
| B8 | **Feedback**: design tem Gostei/Não gostei como toggle por membro (tocar de novo limpa), "Menos disso" com 5 motivos e "Silenciar só para mim"; o motor tem `submit_feedback(up/down/less)` sem motivo nem "limpar" | Tabela `match_feedback(match_id, profile_id, value, reason)` + RPC que aceita `null` (limpar) e motivo; "silenciar só para mim" = `watch_overrides.muted` |
| B9 | **Deep links**: design usa `/achados/[id]` e `/resumos/[id]`; o contrato v1 usa `/achado/…` e `/resumo/…` | Mudar `DeepLinks` no shared para as rotas do design (id = `match_id`) |
| B10 | **Teste de site**: design mostra etapas reais (`validating_url → connecting → detecting_offers → building_preview`) e exige SSRF/DNS-rebinding bloqueados | `site_tests.stage`, com o worker atualizando a cada etapa; validação de URL no servidor (Fase 3 do motor) |
| B11 | **Saúde**: `ok/degraded/down/unknown` × `healthy/delayed/failing/quota_exceeded/unknown` | Mapear na view `v_source_health` (+ `quota_exceeded` derivado de `v_quotas`) |
| B12 | **Status do monitor** `active/paused/degraded/error` | Derivado: pausado → `paused`; alguma fonte do monitor `down` → `degraded`; todas → `error` |
| B13 | **Critérios do wizard** que o Zod não tem: bebês, bagagem de mão, "qualquer destino", origem MII (Marília), quartos/cancelamento/café (hotel), cidade (delivery), "frete grátis OU retirada" combinados, marcas **preferidas** (o motor só tem marcas **obrigatórias**) | Estender os schemas do `packages/shared`; marcas preferidas viram critério de preferência |
| B14 | **Casa e convite**: design = 1º login cria a casa e convida por e-mail (`/convite/[token]`), com aceite explícito; o motor criou a casa e 2 perfis por seed ("Gui"/"Esposa") sem usuário | RPC `bootstrap_household` (o 1º login assume a casa do seed, se ela ainda não tiver dono) + `invites` por e-mail com token; limite de 2 membros |
| B15 | **Dinheiro**: design guarda centavos inteiros; o banco usa `numeric(12,2)` | Manter o banco; converter na camada de serviço (`toCents`/`fromCents`) |
| B16 | **Catálogo de lojas**: os status do design são ilustrativos (Amazon e ML "Suportado", iFood "Indisponível"); os reais vêm de `sites` (Amazon e ML **parciais**, Havan suportado, iFood experimental) | A UI lê do backend; nada é hardcoded |
| B17 | **"Descreva com suas palavras" → sugerir critérios**: o design pede para não presumir IA | Campo aceito e guardado como contexto; "Sugerir critérios" só aparece quando o endpoint existir (Haiku, Fase 3 do motor) |
| B18 | **Histórico de notificações**: `queued/sent/failed/opened/unknown` × `queued/sent/grouped/suppressed/failed/opened` | Mapear; `grouped` e `suppressed` aparecem como "No resumo" e "Só no app" |

Nada disso bloqueia as primeiras entregas: telas e componentes são feitos contra **interfaces tipadas com mocks**, e o backend v2 entra depois.

---

## 2. Arquitetura técnica

```
apps/web (Next.js 16 App Router · React 19 · TS strict · Tailwind v4 · lucide-react)
├─ src/app/                       rotas (grupos de layout)
│   ├─ (public)/entrar, auth/confirmar, convite/[token]
│   ├─ (setup)/configuracao/instalar, configuracao/notificacoes, onboarding
│   ├─ (tabs)/achados, monitores, lojas, ajustes          ← AppShell + BottomNav
│   ├─ (stack)/achados/[id], resumos/[id], lojas/[id], lojas/adicionar, ajustes/*   ← header com voltar, sem nav
│   └─ (wizard)/monitores/novo, monitores/[id]/editar     ← header de wizard + StickyActionBar
├─ src/styles/tokens.css          GERADO de design/tokens.json (script) → --app-* + @theme inline
├─ src/components/{primitives,patterns,domain,layout}/   (estrutura do components.md)
├─ src/domain/                    tipos e regras puras da UI: AsyncState, Recipient, CriterionResult…,
│                                 formatação (centavos, datas relativas pt-BR), recipient relativo ↔ IDs,
│                                 filtros/ordenação do feed, schema do wizard (união discriminada)
├─ src/services/                  PORTAS (interfaces): Offers, Monitors, Stores, Notifications,
│   ├─ mock/                      Household, Health, Auth, Push, SiteTest
│   └─ supabase/                  implementações; escolha por NEXT_PUBLIC_DATA_SOURCE=mock|supabase
├─ src/lib/query/                 TanStack Query (cache, mutações otimistas com rollback,
│                                 persistência offline em IndexedDB)
└─ src/sw/                        service worker (Serwist): app shell, cache de leitura, push,
                                  notificationclick focando a janela existente
packages/shared                   reaproveitado: schemas Zod dos critérios (gera os formulários),
                                  DeepLinks, decideDelivery (prévia), tipos do contrato
```

Decisões:
- **Server Components** para shell e páginas estáticas; **Client Components + TanStack Query** para dados, porque o app precisa funcionar offline com cache, ter feedback otimista e mostrar banner de "novos achados" via Realtime. Supabase direto do cliente (RLS); a service role nunca vai ao front.
- **Tokens**: `scripts/gen-tokens.ts` lê `design/tokens.json` e gera `tokens.css` (claro/escuro, tipografia, raios, sombras, movimento, z-index). Um teste falha se o CSS estiver desatualizado. Outro teste calcula o **contraste WCAG** dos pares texto/fundo e exige AA.
- **Tema** Sistema/Claro/Escuro com script inline anti-flash (`data-theme` antes da pintura).
- **Acessibilidade**: Radix (Dialog/Popover headless) para focus trap e restore em BottomSheet e Dialog; foco no `h1` a cada troca de rota; `aria-current`, `aria-pressed`, `aria-live` nos toasts; reduced motion global.
- **Formulários**: react-hook-form + resolvers Zod (os mesmos schemas do `shared`); CurrencyField em centavos.
- **Estado de URL**: filtros do feed em query string (hook próprio); scroll restaurado; rascunho do wizard em `localStorage`, por usuário e casa.
- **Gráfico**: SVG próprio (184 px, lacunas reais, linha tracejada da mediana, tabela acessível), sem Recharts.
- **PWA**: manifest e ícones de `design/assets`; detecção de standalone/plataforma; `beforeinstallprompt` só quando o evento existir; permissão de push só por gesto; o push nunca simula sucesso.
- **Testes**: Vitest + Testing Library (domínio e componentes); Playwright em 360×800, 390×844 e 430×932, claro/escuro, com axe-core (0 violações sérias) e checagem de overflow horizontal.
- **Deploy**: Vercel (Hobby) via CLI, com previews por PR.

---

## 3. Plano incremental (cada incremento termina testado e no ar)

**Inc. 1: Fundação e design system**
- Scaffold de `apps/web`, pipeline de tokens, fonte Plus Jakarta Sans (next/font), tema.
- AppShell com safe areas, AppHeader (root/detail/wizard), BottomNav (4 links + Criar 48×48).
- Primitivos: Button, IconButton, TextField, CurrencyField, TextArea, Select, Checkbox/Radio/Switch, Slider, Chip, StatusBadge, Skeleton.
- Padrões: BottomSheet, Dialog, Toast, Empty/Error/Offline, StepIndicator, SegmentedControl, StickyActionBar.
- Página interna `/dev/ui` com todos os estados.
- Rotas do mapa criadas com placeholders.
- *Aceite*: sem overflow em 360/390/430; alvos ≥ 44 px; contraste AA validado por teste; navegação por teclado; reduced motion; axe sem violações sérias; typecheck e testes passando.

**Inc. 2: Domínio, contratos e mocks**
- Tipos do `components.md`; formatadores (centavos, "Há 12 min", "Ontem", dd/MM); recipient relativo.
- Interfaces de serviço e implementação **mock** com os dados ilustrativos do `screens.md`.
- Chave de simulação `?estado=carregando|erro|vazio|offline` para exercitar todos os estados.
- *Aceite*: testes unitários; desconto desconhecido nunca vira 0%; preço em cache sempre rotulado como histórico.

**Inc. 3: Achados**
- Feed: filtros na URL, ordenação, cards, banner de novos achados, scroll restaurado.
- Detalhe: hero, PriceDisplay (real × anunciado com a sheet "Dois descontos"), WhyGoodPanel + sheet do score, PriceHistoryChart 7/30/90 com tabela, CriterionChecklist, StoreComparison, FeedbackActions (toggle, "Menos disso" com motivos, pausar compartilhado com diálogo), "Abrir na loja".
- *Aceite*: todos os estados do `screens.md` §5–6; encerrado e sem histórico; nada riscado.

**Inc. 4: Monitoramentos**
- Lista (resumo, filtros, menu, excluir/pausar com impacto compartilhado).
- Wizard de 7 etapas: CategoryPicker, Subcategoria, busca, StoreSelector com capacidades e status, CriteriaForm gerado dos schemas (produto/viagem/hotel/pacote/delivery) com obrigatório × preferência e critérios não suportados explicados, RecipientPicker, FrequencyPicker, Revisão.
- Rascunho automático, confirmação de saída, modo edição, templates do onboarding.
- *Aceite*: flows §6; voltar preserva tudo; nada é ativado sem confirmação do servidor (mock).

**Inc. 5: Lojas e Ajustes**
- Catálogo, detalhe da fonte, adicionar site (validação, etapas reais simuladas pelo mock, prévia, falha).
- Ajustes: raiz, categorias (árvore com alternativa ao arrastar), notificações pessoais (salvar explícito, prévia, privacidade), histórico, resumo, casa e aparelhos, saúde, aparência, instalação, privacidade/sobre.
- *Aceite*: telas 9–15 com todos os estados.
- *Feito (04/12/2026)*. Pendências conscientes: (1) o assistente ainda lê a árvore fixa do design, então categorias criadas pela casa só aparecem nele quando as categorias vierem do banco (Inc. 6/7); (2) o envio de teste e "Ativar notificações" usam o mock até a inscrição Web Push real (Inc. 7); (3) a tela de permissão `/configuracao/notificacoes` (screens §3) fica para o Inc. 7, junto com a inscrição.

**Inc. 6: Backend v2 (motor)**
- Migrations e ajustes B1–B18 (categorias, frequência por monitor, `criteria_results`, `match_feedback`, privacidade, opt-in de urgente, bootstrap da casa, convites, `site_tests.stage`, mapeamentos).
- `CONTRACT.md` v2; testes do motor atualizados.
- *Aceite*: teste de contrato Zod × banco verde; dispatcher com relógio simulado cobrindo monitor × pessoa.
- *Feito (04/12/2026)*: migrations `20261204000001_contract_v2` e `…02_sites_real_status` aplicadas no Supabase; `db-types.ts` gerado. Pendências conscientes: (1) o motor ainda não avalia os critérios novos do v1.2 (aparecem como `unsupported` em `criteria_results`); (2) `bootstrap_household` só funciona depois de configurar `app_config.allowed_emails` (fora do repositório, no Inc. 7); (3) "verificar novamente" usa `dispatch_workflow`, que depende do PAT do GitHub ainda pendente.

**Inc. 7: Dados reais, autenticação e PWA**
- Implementação Supabase dos serviços; magic link (sessão navegador ↔ app instalado); convite e aceite.
- Service worker: cache offline, push, deep links, foco de janela existente; instalação e permissão.
- Realtime de novos achados; deploy na Vercel.
- *Aceite*: E2E login → criar monitor → push de teste chega no celular real (iPhone instalado e Android) → toque abre `/achados/[id]`; offline com cache mostra o banner.

- *Feito (04/12/2026)*: serviços reais (`services/supabase`, escolhidos por `NEXT_PUBLIC_DATA_SOURCE=supabase` só em produção; prévias e CI seguem no mock), login por link mágico com passagem de sessão por código (iPhone), primeiro acesso com código da casa, convite e aceite, guarda de rotas, Serwist (`/serwist/sw.js`, offline, push, `notificationclick` focando a janela), `/configuracao/notificacoes`, rotas `/api/push/inscricao`, `/api/push/teste`, `/api/monitores/interpretar` (Claude Haiku, com teto e fallback por regras) e `/api/auth/passagem`, Realtime. Teste de integração opt-in (`INTEGRATION=1`) cria uma casa temporária e exercita os serviços contra o banco de produção.
- Desvios conscientes: (1) o plano gratuito do Supabase não permite editar o e-mail de acesso sem SMTP próprio, então o e-mail é o padrão (em inglês) e não traz código; a passagem de sessão resolve o iPhone. Com um SMTP (ex.: Resend), dá para trocar o modelo para pt-BR. (2) O limite de e-mails do SMTP padrão é baixo (2 por hora no projeto): o convite também pode ser compartilhado por link. (3) Sem "Termos de uso" no rodapé do login, porque não existe esse texto. (4) `ANTHROPIC_API_KEY` configurada na Vercel e no GitHub (05/12/2026): interpretação por IA ativa no app e leitura dos encartes da Havan no robô; sem a chave, valem as regras. `APIFY_TOKEN` no GitHub (Instagram da Havan a cada 6 h). (5) PAT do GitHub no Vault (05/12/2026): ciclo a cada 15 minutos pelo pg_cron, "Testar site" e "Verificar novamente" funcionando (teste opt-in com `DISPATCH=1`).

**Inc. 8: Acabamento do PWA e qualidade**
- *Feito (05/12/2026)*: o assistente usa a árvore de categorias da casa (subcategorias criadas aparecem; excluídas somem); atalhos no manifesto (Novo monitoramento, Achados); puxar para atualizar no feed (o botão continua como alternativa acessível); ressincronização da inscrição de push a cada abertura, sem reativar aparelho removido pela casa, e `pushsubscriptionchange` no service worker; lógica do service worker extraída e testada (notificação, destino do toque, 👍/👎, bloqueio de links externos); implementação dos serviços carregada sob demanda (Zod, dados de demonstração e Supabase fora do pacote inicial).
- Lighthouse (mobile, 4G lento simulado, CPU calibrada para a máquina de medição): produção com sessão real e cache frio: `/achados` 99, `/monitores` 99, `/lojas` 100, `/ajustes` 100 (LCP 1,0–2,1 s); acessibilidade e boas práticas 100. `/entrar` não registrava pintura (o conteúdo entrava com animação a partir de opacidade 0 e era renderizado só no cliente); corrigido (casca pré-renderizada + animação só em navegação): 93 no build local.
- Cuidado: rajadas de tráfego automatizado contra a produção (Lighthouse, curl em laço, navegador headless) acionam o "Security Checkpoint" padrão da Vercel para clientes automatizados. Navegadores reais passam sozinhos; medições automáticas ficam bloqueadas por um tempo.

**Inc. 9: Motor avalia marcas**
- *Feito (05/12/2026)*: `preferred_brands` e `avoid_brands` avaliados (contrato v2.2). Viagens e delivery continuam `unsupported` até existir fonte desses tipos.

Dependências externas: os Inc. 1–5 rodam só com mocks (localmente e em preview da Vercel). Os Inc. 6–7 dependem do **login no Supabase** (ainda pendente) e da **Vercel**.

---

## 4. Riscos
- **Web Push no iOS**: só com o app instalado na Tela de Início; sem botões nem imagem; o teste em aparelho real é obrigatório.
- **Magic link × PWA instalado no iOS**: o link abre no Safari, não no app instalado. Mitigação: o link confirma a sessão no Safari e o app pede um código de 6 dígitos (OTP do Supabase) como alternativa.
- **Serwist × Next 16**: validar no Inc. 1; o plano B é um service worker escrito à mão.
- **WCAG**: a meta é AA, verificada por testes automáticos + revisão manual; não é certificação.

---

## 5. Decisões tomadas (03/12/2026)
1. **Urgentes no horário silencioso**: exceção opt-in por pessoa, desligada por padrão (segue o design).
2. **Categorias**: o seed passa a ser a árvore de 8 categorias do design.
3. **Limite diário padrão**: 5 avisos por pessoa; cada resumo conta como 1.

---

## 6. Ajustes pelo prompt da parte 2 (03/12/2026)
- **Componentes**: shadcn/ui + Radix (copiados para `src/components/primitives`, re-estilizados com os tokens; nada de tema padrão do shadcn).
- **Formulários**: react-hook-form + zodResolver com os schemas de `packages/shared`; o formulário de critérios é gerado dos metadados (`label`, `help`, `unit`, `adapters`); critérios não suportados pelas lojas escolhidas ficam desabilitados, com explicação.
- **Rotas serverless** (Vercel Functions, com o JWT do usuário e rate limit por usuário):
  - `POST/DELETE /api/push/subscription` (registrar/remover; chama a RPC com o token do usuário, então a RLS continua valendo);
  - `POST /api/push/test` (envia o teste com VAPID; a chave privada fica só no servidor);
  - `POST /api/monitors/interpret` (texto livre → critérios, Claude Haiku, com teto mensal);
  - `POST /api/sites/test` → **ajuste proposto**: o contrato v1 já dispara o teste pelo próprio banco (RPC `request_site_test` → pg_net → workflow). A rota apenas chama essa RPC, sem guardar token do GitHub na Vercel (menos segredo exposto, mesmo resultado). Se você preferir `repository_dispatch` direto da Vercel, é só trocar a implementação; o workflow já aceita os dois gatilhos.
- **Monitoramentos**: pausar, duplicar e **arquivar** (o arquivamento substitui o "excluir" do design: some da lista, e os achados continuam no histórico). Entra no contrato v2: `watches.archived_at`.
- **PWA**: manifest com atalhos (Novo monitoramento, Achados), Serwist (precache do shell, cache de runtime, `/offline`), push e `notificationclick` focando a janela existente, feedback 👍/👎 pelas ações da notificação, ressincronização da inscrição a cada abertura do app.
- **Feed**: puxar para atualizar (com botão alternativo) e Realtime.
- **Qualidade**: Lighthouse mobile ≥ 90 (Performance, Acessibilidade, Boas práticas) e checklist de PWA instalável; Playwright nos perfis iPhone e Pixel cobrindo login, onboarding, criar monitoramento, testar site, mudar frequência e feedback; teste do service worker (push simulado → clique abre o detalhe certo).
- **Cada incremento vai ao ar na Vercel**: depende do login na Vercel (pendente).
