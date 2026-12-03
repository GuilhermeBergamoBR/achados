# Achados — Component Library
Version: 1.0 · React + TypeScript · Tailwind + tokens.json · lucide-react

## 1. Folder structure
`components/primitives/`, `components/patterns/`, `components/domain/`, `components/layout/`.

## 2. Shared contracts
```ts
type AsyncState = 'idle' | 'loading' | 'success' | 'empty' | 'error' | 'offline';
type Recipient = 'self' | 'partner' | 'both';
type SupportStatus = 'supported' | 'partial' | 'experimental' | 'unavailable';
type CriterionResult = 'passed' | 'failed' | 'unknown' | 'unsupported' | 'not_applicable';
type Frequency = 'instant' | 'interval' | 'daily' | 'urgent_only';
type MonitorStatus = 'active' | 'paused' | 'degraded' | 'error';
type OfferStatus = 'available' | 'expired' | 'unverified';
type SourceHealth = 'healthy' | 'delayed' | 'failing' | 'quota_exceeded' | 'unknown';
```
Recipient é relativo ao membro autenticado; persistir IDs reais. Props abaixo são sugestões de contratos, não esquema final de backend.

## 3. Primitives

### Button
Variants: primary | secondary | outline | ghost | danger. Sizes sm 44px, md 48px, lg 52px (default). States default/hover/pressed/focus/disabled/loading. Anatomy: leading icon? + label + trailing icon?. Props: `variant, size, fullWidth, loading, disabled, leadingIcon, trailingIcon, children, onClick, type`. Radius md. Loading preserva largura e impede envio duplicado. Primary usa primary/on-primary; danger danger/danger-soft.

### IconButton
Variants ghost/outline/filled. Props `icon, accessibleLabel, pressed, disabled, variant, onClick`. Mínimo 44×44; ícone 20/24px; nome acessível obrigatório.

### TextField
Variants text/email/number/password/url/search. Anatomy label + indicador? + input + helper/error. Props `id, label, value, onChange, type, placeholder, required, error, disabled, helperText, leadingIcon, trailingAction, autoComplete, inputMode`. Input 16px/52px; label sempre visível, placeholder nunca único label; erro associado com aria-describedby.

### CurrencyField
Extende TextField. Props `valueInCents, onChange, currency, min, max`. Exibe R$ 350,00; armazena centavos inteiros; vazio = null, não zero; aceita separador decimal brasileiro.

### TextArea
Props `label, value, onChange, placeholder, maxLength, minRows, error, helperText`. Altura mínima 112px, auto-grow.

### SelectField
Variants native/bottom-sheet/searchable. Props `label, options, value, onChange, multiple, disabled, error, searchable`. Native para opções simples, sheet para listas longas, busca para lojas/aeroportos/destinos.

### Checkbox / Radio / Switch
Props `checked, onChange, disabled, label, description, error, disabledReason`. Anatomy controle + label + descrição?. Linha inteira clicável, min 44px. Switch indica configuração binária; checkbox multi, radio exclusivo. Configurações pessoais da tela 11 exigem salvar explicitamente.

### Slider
Props `value, onChange, min, max, step, formatValue, label`. Valor numérico separado, alternativa input numérico, teclado acessível.

### Chip
Variants filter/category/tag/persona. States default/selected/disabled. Props `label, icon, selected, removable, onSelect, onRemove, disabled`. Altura visual 32px, área interativa ≥44px; tags estáticas sem exigência de toque.

### StatusBadge
Variants neutral/success/warning/danger/info/experimental. Props `label, variant, icon`. Não interativo; caption, radius full; experimental usa persona-partner; texto além da cor.

### Skeleton
Variants text/image/circle/card/chart. Props `width, height, radius, variant`. Mesmas dimensões do conteúdo; shimmer 1400ms, estático com reduced motion; aria-hidden.

## 4. Patterns

### AppHeader
Variants root/detail/wizard. Anatomy back? + title/subtitle + actions. Props `title, subtitle, showBack, onBack, actions, sticky, variant`. Altura mínima 56px; h1 nas raízes; detalhe/wizard com voltar; quebra de título, safe area superior.

### BottomNav
Achados | Monitores | Criar | Lojas | Ajustes. Props `activeRoute, onNavigate, unreadCount, onCreate`. Quatro links + ação Criar (não aba); ativo primary; ícone + label 12px; 64px + safe-area; botão Criar 48×48; aria-current=page. Ocultar no wizard, auth e detalhe.

### StickyActionBar
Props `primaryAction, secondaryAction, loading, disabled, children`. Fixa/sticky acima safe-area; fundo surface e borda superior; padding de conteúdo correspondente; não cobrir campos/erros focados.

### FilterBar
Props `categories, categoryId, recipient, storeIds, onChange, onReset, activeCount`. Chips horizontais de categoria + controles pessoa/loja/filtros. URL query quando viável; preservar ao voltar; sheet limpar/aplicar.

### BottomSheet
Variants compact/half/full. Props `open, onOpenChange, title, description, children, footer, variant`. Radius superior 24px; transition medium; semântica dialog, trap/restore focus; Escape, fechar e backdrop quando seguro; swipe opcional.

### Dialog
Props `open, title, description, confirmLabel, cancelLabel, destructive, onConfirm, onCancel, loading`. Destrutivo/irreversível; foco inicial na ação segura.

### Toast
Variants success/info/warning/error/undo. Props `message, variant, actionLabel, onAction, duration`. 4000ms default, undo ≥8000ms; pausa no foco/hover; aria-live; erros críticos inline também; acima nav/action bar.

### EmptyState
Props `icon, title, description, actionLabel, onAction, compact`. Ícone 48px + título + descrição + CTA opcional. Explicar ação útil.

### ErrorState
Props `title, description, retryLabel, onRetry, technicalCode, compact`. Default: “Não conseguimos carregar esta página.” / “Tentar novamente”.

### OfflineBanner
Props `lastSyncedAt, hasCachedData, onRetry`. “Você está offline.” / “Mostrando dados da última atualização.” Inline não bloqueante com cache; desabilitar ações de rede; preço cacheado nunca atual.

### StepIndicator
Props `currentStep, totalSteps, label`. Label + barra, ex. “Etapa 5 de 7 · Critérios”; informativo, não interativo; preservar draft ao voltar.

### SegmentedControl
Props `options, value, onChange`. 2–3 opções; min 44px; semântica radio.

## 5. Domain — Offers

### OfferCard
Variants default/compact/urgent/expired. Props `offerId, title, imageUrl, category, storeName, currentPrice, normalPrice, realDiscount, announcedDiscount, score, reason, recipient, discoveredAt, verifiedAt, urgentReason, status, unread, onOpen`.
Anatomy: categoria + tempo; thumbnail 80×80 contain + nome; preço; desconto real + preço normal; motivo; loja + score + persona. Padding16, gap12, radius16, surface + border. Card inteiro é link; sem botões aninhados. Desconto anunciado secundário normalmente só no detalhe. Urgente com label pequeno; expirado conserva histórico e “Oferta encerrada”; desconto desconhecido não vira 0%. Preserve proporções de imagens.

### PriceDisplay
Variants card/hero/comparison/historical. Props `amountInCents, currency, unit, normalPrice, realDiscount, announcedDiscount, priceBasis, historySufficient, verifiedAt`. Números tabulares; desconto real prioritário; unidades por pessoa/trecho etc; nunca comparar bases incompatíveis.

### ScoreIndicator
Props `score, explanation, showLabel`. “Score 92” neutro; 0–100 ou “Sem score”; não probabilidade de economia; explicar no detalhe; sem gauge gigante.

### PersonaBadge
Props `recipient, partnerName`. self → Eu + UserRound; partner → nome ou Ela + UserRound; both → Ambos + UsersRound. Cores de tokens.

### CategoryIcon
Props `categoryId, icon, size, container`. Mapping tokens; categorias customizadas usam ícones permitidos; fallback Shapes.

### WhyGoodPanel
Props `summary, evidence, confidence, updatedAt`. Sparkles + “Por que vale a pena?” + evidências verificáveis. Não inventar urgência/evidência.

### PriceHistoryChart
Props `points, normalPrice, currency, period, onPeriodChange, selectedPoint, onPointSelect, priceBasis, sampleCount, lastUpdatedAt`. Períodos 7d/30d/90d, default 30d. Seletor + gráfico 184px + legenda + resumo. Linha chart-price, referência tracejada chart-reference, lacunas em dados faltantes, tabela acessível, toque/foco mostra data/preço, eixos honestos.

### CriterionChecklist
Props `criteriaResults`; item `criterionLabel, expectedValue, observedValue, result, explanation, required`. passed CheckCircle “Atendido”; failed XCircle “Não atendido”; unknown HelpCircle “Não verificado”; unsupported Info “Não suportado”; not_applicable Minus “Não se aplica”. Obrigatórios verificados e atendidos antes do push; preferências falhas/desconhecidas podem reduzir score.

### StoreComparison
Props `offers, currentStoreId, currency, priceBasis`. Loja + preço comparável + frete + timestamp. Ordenar total comparável crescente; destacar melhor preço verificado; frete desconhecido explícito; incomparáveis separados.

### FeedbackActions
Props `feedback, onLike, onDislike, onLessLikeThis, onPauseMonitor, loading`. Gostei/não gostei mutuamente exclusivos por membro, toque novamente limpa. “Menos disso” abre preferências; pausar compartilhado confirma; não alterar critérios obrigatórios silenciosamente.

## 6. Domain — Monitors

### MonitorCard
Variants active/paused/degraded/error. Props `id, name, category, subcategory, storeCount, recipient, frequency, status, criteriaSummary, lastCheckedAt, findingsCount, onOpen, onPause, onResume, onEdit, onDelete`. Ícone + nome + menu; status + critérios; resultados + persona.

### CategoryPicker
Props `categories, selectedId, onSelect`. Grid 2 colunas, item ≥88px; ícone + nome + contagem opcional.

### SubcategoryPicker
Props `categoryId, items, selectedId, onSelect`. Linhas selecionáveis ≥56px.

### MonitorTemplateCard
Props `name, description, categoryId, suggestedCriteria, icon, onSelect`. Exemplos passagens, eletrodomésticos, delivery grátis. Preenche draft revisável, nunca ativa sem confirmação.

### NaturalLanguageField
Props `value, onChange, onInterpret, suggestedCriteria, isInterpreting, error`. “Descreva com suas palavras”; opcional; sugestões editáveis, sem sobrescrever critérios sem confirmação; não presumir IA implementada.

### StoreSelector
Props `stores, selectedIds, onChange, requiredCapabilities, searchQuery`. Multi; status em cada linha; indisponíveis não selecionáveis; parcial lista capacidades faltantes.

### CriteriaForm
Variants product/travel/delivery. Props `categoryId, subcategoryId, criterionSchema, values, errors, storeCapabilities, onChange`. União discriminada por categoria; sem campos irrelevantes; não suportados desabilitados com explicação; se apenas algumas fontes suportam obrigatório, explicar quais não qualificam; distinguir obrigatório de preferência.

### RecipientPicker
Props `value, members, onChange, pendingInvitation`. 3 cards de largura igual, ≥88px; ícone + nome + seleção. Convite pendente não recebe até aceitar e ativar push.

### FrequencyPicker
Props `value, intervalHours, dailyTime, quietHours, dailyLimit, onChange`. instant/interval/daily/urgent_only; intervalos 2/4/6/12h; campos condicionais; herdar restrições pessoais, nunca ignorar quiet hours sem consentimento.

### MonitorReview
Props `draft, warnings, estimatedFrequency, onEditStep, onSubmit, isSubmitting`. Resumo + editar + CTA “Começar a monitorar”; mostrar tudo configurado, limitações explícitas, não estimar volume sem dados.

## 7. Domain — Stores

### StoreRow
Props `id, name, domain, logoUrl, supportStatus, capabilities, selected, onOpen`. Logo40 + nome/domínio + status + chevron.

### SupportBadge
supported “Suportado” success; partial “Parcial” warning; experimental “Experimental” experimental; unavailable “Indisponível” danger. Backend determina suporte, não popularidade.

### CapabilityList
Props `capabilities, supportedCriteria, unsupportedCriteria, lastVerifiedAt`.

### SourceTestProgress
Props `stage, status, error, onCancel, onRetry`. Stages validating_url/connecting/detecting_offers/building_preview/complete/failed. Etapas reais, sem percentuais inventados; cancelar quando possível; anunciar mudanças relevantes.

### SourcePreview
Props `url, detectedStoreName, detectedOffers, supportStatus, limitations, onSave, onRetry`. Prévia de resultado real; sucesso não garante monitoramento confiável.

### CategoryTree
Props `nodes, expandedIds, onToggle, onAdd, onRename, onMove, onDelete`. Raiz + uma subcategoria, indent24, expand acessível, alternativa a drag-and-drop, tratar dependências antes de apagar.

## 8. Domain — Notifications

### NotificationPreview
Variants individual/urgent/digest. Props `appName, title, body, timestamp, icon, imageUrl, platform, variant`. Ilustrativa, payload real, essencial primeiro, OS controla truncamento/grupo/apresentação.

### NotificationHistoryRow
Props `type, title, preview, sentAt, recipient, deliveryStatus, destination, onOpen`. queued/sent/failed/opened/unknown. “Enviada” = despacho ao serviço push; não afirmar exibição sem sinal confiável.

### DigestCard
Props `periodStart, periodEnd, offerCount, totalPotentialSavings, offers, onOpen`. Agrupar por categoria, soma potencial opcional, não inferir economia realizada nem estimular compra de tudo.

### QuietHoursField
Props `enabled, startTime, endTime, timezone, allowUrgent, onChange`. America/Sao_Paulo default; intervalo atravessa meia-noite; exceção urgente opt-in.

### DeviceRow
Props `deviceId, name, platform, permission, subscriptionStatus, lastSeenAt, isCurrent, onTest, onRemove`.

### HealthStatusRow
Props `sourceName, status, lastCheckedAt, nextCheckAt, quotaUsed, quotaLimit, errorSummary, onRetry`. Desconhecido “Não informado”; sem cotas/horários inventados.

## 9. Motion
Press scale .98/120ms; cards mudam fundo; rota opacity + 12px/180ms; sheet translateY/240ms; dialog opacity/180ms; wizard fade/180ms; toast fade + 8px/180ms. Sem animações decorativas infinitas; reduced motion desativa transforms não essenciais.

## 10. Async states
Loading skeleton para conteúdo, spinner ação local. Empty contextual. Error preservar entradas e retry. Offline com cache: conteúdo + banner + timestamps; sem cache: empty offline. Feedback pode ser otimista com rollback; criar/excluir/editar monitores só confirmar após servidor.

## 11. Formatting
`Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'})`; dd/MM/yyyy, dd/MM, HH:mm; “Agora”, “Há 12 min”, “Há 2 horas”, “Ontem”. Dinheiro em centavos inteiros; desconhecido null, nunca zero falso.
