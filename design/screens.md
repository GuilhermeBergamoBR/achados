# Achados — Screen Specifications
Version: 1.0 · Verde Cotidiano · pt-BR
Dependencies: DESIGN.md, tokens.json, components.md, flows.md

## 0. Global screen contract

Reference 390×844 CSS px, minimum 360px, desktop max-width 640px. OS owns status bar, notch, Dynamic Island, home indicator, native dialogs and lock screen; do not recreate in production DOM. AppShell: SafeAreaTop → AppHeader → MainContent (scrollable) → BottomNav OR StickyActionBar → SafeAreaBottom. Root screens show bottom nav; detail/onboarding/auth/wizard hide it. `viewport-fit=cover`, `min-height:100dvh`, margin auto, horizontal padding 16px, bottom padding for controls, env safe areas (never duplicate).

Geometry at 390/360: content 358/328px; card inner 326/296px (before border); two-column gap12 → 173/158px; three-column gap8 → 114/104px. Bottom nav 64px + inset, five equal slots 78/72px. Touch targets ≥44×44. Header root h1 24/32 min-height56; detail back44 title16 semibold; wizard back/close + title + progress, sticky.

State precedence: expired session → offline no cache → initial loading no cache → request error no cache → empty → content. With cache preserve data during loading/error, show banner and last successful sync, never full spinner. Shared copy: “Você está offline.” / “Mostrando dados da última atualização.”; no cache “Sem conexão por enquanto.” / “Conecte-se à internet para carregar esta página.”; expired “Sua sessão expirou.” / “Entre novamente para continuar.”; generic “Algo não saiu como esperado.” / “Tentar novamente”.

A11y: base16, secondary13–14, nav12, essential long text ≥14; wrap on zoom; focus visible, semantic headings, labels, error association, live announcements, reduced motion, aria-current/pressed, status never color-only.

### Demo data
All data illustrative, not production claims. Monetary amounts stored in integer cents. Comparable price basis required.

| Field | offer-001 | offer-002 | offer-003 |
|---|---|---|---|
| Title | Jogo de panelas Tramontina 5 peças | São Paulo → Recife | Combo de hambúrguer para 2 |
| Category | Casa > Cozinha | Viagens > Passagens | Comida > Delivery |
| Store | Havan Marília | Azul | iFood |
| Price | 28990 | 79800 | 4990 |
| Normal | 37650 | 115650 | 6990 |
| Real discount | 23% | 31% | 29% |
| Score | 92 | 89 | 84 |
| Recipient | both | both | self |
| Conditions | Retirada grátis; 4,8/5; 312 avaliações | por pessoa; ida e volta; 12/03/2027–19/03/2027 | Entrega grátis |

Offer A merchant reference 44990, announced discount 36%, monitor “Panelas para casa”. All prices/statuses/score/support illustrative. Note iFood unavailable in sample catalog; delivery offer is illustrative historical/demo content, not evidence of a live source.

## 1. Login and household invitation
Routes `/entrar`, `/auth/confirmar`, `/convite/[token]`. Auth without password, shared house + individual prefs. No nav.

### 1A. Login (top to bottom)
1. Centered brand: icon72, top margin48 after safe area, wordmark “Achados” display, gap12.
2. H1 “Boas oportunidades começam aqui.”; body “Encontre o que vale a pena, sem precisar procurar o tempo todo.”
3. TextField “Seu e-mail”, placeholder “voce@email.com”, email autocomplete. CTA “Receber link de acesso”. Helper “Enviaremos um link seguro para você entrar. Não precisa criar senha.”
4. Footer “Privacidade”, “Termos de uso”. No password/social login without implementation.

Validate format, disable invalid, submit on keyboard, no account enumeration. Default empty email/disabled; loading “Enviando link...” spinner; error “Não conseguimos enviar o link. Tente novamente.”; offline “Você precisa de internet para receber seu link.”; empty N/A.

### 1B. Link sent
MailCheck64; “Confira seu e-mail”; “Enviamos um link de acesso para:” + email semibold; “Abra o link para entrar no Achados.” CTA “Abrir meu e-mail” only if reliable mechanism; “Reenviar link”, “Usar outro e-mail”. Suggested cooldown60s, server authoritative, “Reenviar em 42s”. Expired “Esse link expirou” / “Solicite um novo link para entrar.” / “Receber novo link”; invalid “Esse link não está mais disponível.”

### 1C. Create house / invite spouse
Header “Sua casa”; UsersRound80 primary-soft; “Melhor quando é a dois”; “Compartilhem achados e monitoramentos, mantendo as preferências de cada um.” Field “E-mail da outra pessoa” placeholder email@exemplo.com. CTA “Enviar convite”; secondary “Agora não”. Loading “Enviando convite...”; success “Convite enviado!” / “A outra pessoa poderá entrar na sua casa pelo link recebido.” / “Continuar”; pending email + “Convite pendente”, reenviar/cancelar; error “Não conseguimos enviar o convite.”; offline disable submit, allow continue if already authenticated and house confirmed.

### 1D. Accept
“Vocês vão encontrar boas oportunidades juntos!” Show inviter, house name, shared vs personal. “Os monitoramentos podem ser compartilhados. Suas preferências de notificações continuam sendo suas.” “Aceitar convite” / “Recusar”. Invalid “Este convite não está mais disponível.” / “Solicitar outro convite”. Never auto-merge houses.

## 2. PWA installation guide
Routes `/configuracao/instalar`, `/ajustes/instalacao`.

### iPhone / Safari
Header “Instalar o Achados”, back from Settings; icon80; H1 “Seus achados, sempre à mão”; body “Adicione o Achados à Tela de Início para abrir como um app e receber notificações.”
Instruction card surface radius16 padding16; numbered rows ≥64px, icon24, gap12:
1. Share — “Toque em Compartilhar” / “Abra o menu de compartilhamento do Safari.”
2. PlusSquare — “Adicionar à Tela de Início” / “Procure essa opção no menu.”
3. Smartphone — “Abra como app da web” / “Se a opção aparecer, mantenha-a ativada e toque em Adicionar.”
Info “No iPhone, as notificações só funcionam quando o Achados está na Tela de Início.” Sticky “Entendi” / “Agora não”. Entendi reveals leave browser and reopen from Home Screen, never marks installed. Re-evaluate standalone. Compatible iOS starting 16.4; UI varies by version.

### Android / Chrome
Same shell. “Instale o Achados para acessar suas ofertas sem precisar abrir o navegador.”
1. EllipsisVertical “Abra o menu do Chrome”.
2. “Instalar aplicativo” / “A opção também pode aparecer como Adicionar à tela inicial.”
3. “Confirme a instalação” / “O Achados aparecerá junto aos seus apps.”
CTA “Instalar Achados” only when install API/event available; otherwise “Entendi”; “Agora não”.

Installed: CircleCheck48, “Tudo pronto!” / “O Achados já está instalado neste aparelho.” / “Continuar”. Loading detection skeleton; unsupported “Seu navegador não oferece instalação.” / “Você ainda pode usar o Achados pelo navegador.”; error “Não foi possível iniciar a instalação.” + manual instructions; offline cached instructions + connection caveat; empty N/A. Fade180, no fake OS animation.

## 3. Notification permission
Routes `/configuracao/notificacoes`, `/ajustes/notificacoes`.

Pre-permission: BellRing48 in primary-soft96; H1 “Só quando valer a pena”; “Vamos avisar quando encontrarmos algo que realmente combina com o que você procura.” NotificationPreview: Achados · agora / “Panelas Tramontina por R$ 289,90” / “23% abaixo do normal na Havan Marília.” Three checks “Você escolhe a frequência.”, “Respeitamos seu horário silencioso.”, “Nada de promoções aleatórias.” CTA “Ativar notificações” / “Agora não”. Native prompt only on direct CTA; create/restore subscription, register on authenticated backend.

Denied: BellOff, “Notificações desativadas”; “Você pode continuar acompanhando seus achados pelo app. Se quiser receber avisos, altere a permissão nas configurações do aparelho.” CTA “Como ativar” -> platform guide; “Continuar sem notificações”. iPhone “Abra Ajustes > Notificações > Achados e permita as notificações.” Android applicable site/browser/app settings. No repeated prompts or unsupported OS deep links.

States: loading “Conectando este aparelho...”; success “Notificações ativadas!” / “Continuar”; granted subscription failed “A permissão foi concedida, mas não conseguimos conectar este aparelho.” / “Tentar novamente”; install required “Instale o Achados para receber notificações.” / “Ver como instalar”; unsupported “Seu navegador não oferece suporte a notificações.”; offline “Conecte-se à internet para ativar os avisos.”; empty N/A.

## 4. Onboarding
Route `/onboarding`, internal interests/suggestions/first-monitor.

Step 1: header “Vamos começar” progress1/2; H1 “O que vocês gostam de encontrar?”; “Escolha as categorias que fazem sentido para a sua rotina.” CategoryPicker 2 columns, cards104, icons28, selected primary-soft + primary border: Viagens/Plane, Comida/Utensils, Casa/House, Eletrônicos/Laptop, Moda/Shirt, Lazer/Ticket, Saúde/HeartPulse, Outros/Shapes. Multi-select, initially none; CTA “Continuar” disabled until selected; “Pular por enquanto”. Personalizes templates only, no monitors/push created.

Step 2: progress2/2; “Deixe a gente procurar por você” / “Comece com uma sugestão ou crie algo do seu jeito.” Template cards ≥88: “Panelas para casa” / “Jogos de panelas com preço abaixo do normal e até R$ 350.” (Casa/Cozinha); “Uma viagem a dois” / “Passagens para viajar pagando menos.” (Viagens/Passagens); “Delivery que compensa” / “Ofertas com entrega grátis.” (Comida/Delivery). CTA “Criar do meu jeito” / “Explorar o app primeiro”. Templates prefill reviewable wizard; user confirms. Persist completion after backend confirmation; allow skip.

Loading category/template skeleton; empty “Ainda não temos sugestões para essas categorias.” / “Criar monitoramento”; error “Não conseguimos carregar as sugestões.” preserve selection; offline save local selections and cached templates, no monitor creation.

## 5. Achados — Main feed
Route `/achados`; BottomNav active Achados.

Top to bottom:
- Root AppHeader “Achados” + Bell IconButton -> history, unread dot only when unread. Subtitle “Boas oportunidades para vocês.” (single member: “Boas oportunidades para você.”).
- FilterBar: scroll chips Todos/Casa/Viagens/Comida/Eletrônicos, 32 visual/44 touch, gap8, single selected primary. Second row person filter UsersRound “Todos da casa”, store Store “Todas as lojas”, count optional; wrap at360. Person sheet Todos da casa/Para mim/Para [nome]/Para ambos. Para mim includes self+shared; partner includes partner+shared; both shared only. Store sheet search + multi-select + “Aplicar filtros” / “Limpar”.
- Results header “Achados recentes” + ArrowDownUp “Recentes”; sorting Mais recentes/Maior desconto real/Maior score; unknown discounts last.
- OfferCard list one per row, gap12; widths358/328, padding16, border1 radius16, content-driven height ~240–280. Category “Casa · Cozinha” + “Há 12 min”. Thumbnail80 contain + title “Jogo de panelas Tramontina 5 peças”; price24/32 weight800 “R$ 289,90”; green “23% abaixo do normal” 14 semibold; secondary13 “Normal: R$ 376,50”. Reason surface-muted radius12 padding12 “Menor preço observado nos últimos 30 dias, com retirada grátis.” Footer Havan Marília + Score 92 + Ambos. At360 title/discount/footer wrap.
- Second: “São Paulo → Recife”, “R$ 798,00 por pessoa”, “31% abaixo do normal”, “Ida e volta · 12 a 19/03/2027”, Azul, Score89, Ambos.
- Third: “Combo de hambúrguer para 2”, R$49,90, 29% abaixo do normal, Entrega grátis, iFood, Score84, Eu.
- BottomNav Achados / Monitores / + / Lojas / Ajustes.

Tap card detail; return restores filters/scroll. Pull-to-refresh optional, visible refresh alternative. “2 novos achados” banner tap updates/scrolls top; no unexpected reordering; pagination/load more. Motion filters120ms, loading fade180, card press muted, route180, no celebration.

States: loading header/filter + 3 skeletons + active nav. No monitors Radar “O que vamos procurar?” / “Crie seu primeiro monitoramento e deixe o Achados encontrar oportunidades.” / “Criar monitoramento”; active empty SearchCheck “Nada que valha a pena por enquanto” / “Continuamos procurando. Quando aparecer algo bom, você vai saber.” / “Ver meus monitoramentos”; filtered empty “Nenhum achado com esses filtros” / “Limpar filtros”; error “Não conseguimos carregar seus achados” / “Tentar novamente”; offline cache banner + absolute verification timestamps; no cache global empty. Expired “Oferta encerrada” + last observed price; unknown history “Ainda sem histórico suficiente”.

## 6. Offer detail
Route `/achados/[id]`. Back header, no BottomNav, StickyActionBar.

1. Header “Detalhe do achado”; ArrowLeft; EllipsisVertical menu Compartilhar/Editar monitoramento/Pausar monitoramento. Share API or safe copy fallback.
2. Product hero image full content width, height168, contain, surface, radius16. Travel route summary + Plane, optional representative image; delivery photo must not misrepresent exact item. Below category Casa · Cozinha, H1 “Jogo de panelas Tramontina 5 peças”, Havan Marília, Ambos.
3. Price hero R$ 289,90 32/40 weight800; “23% abaixo do normal” 16 semibold success; “Preço normal: R$ 376,50”; secondary13 “A loja anuncia 36% de desconto”; info “Entenda a diferença”. Sheet “Dois descontos diferentes”: “Desconto real” / “Comparação com os preços que observamos para esta mesma oferta.”; “Desconto anunciado” / “Comparação com o preço de referência informado pela loja.”; “Usamos o desconto real para avaliar a qualidade do achado.” Fulfillment “Retirada grátis”; “Verificado hoje às 14h32”. Never strike through observed normal as merchant previous sale.
4. WhyGoodPanel primary-soft radius16 padding16. “Por que vale a pena?”; “Este é o menor preço observado nos últimos 30 dias. Está abaixo do seu limite de R$ 350 e permite retirada grátis em Marília.” Evidence TrendingDown “Menor preço em 30 dias”; Wallet “R$ 60,10 abaixo do seu limite”; Truck “Retirada grátis”. Footer “Score 92 de 100” + info. Sheet “Como avaliamos este achado”: real backend contributions; illustrative Economia38/40, Preferências25/30, Confiabilidade19/20, Atualidade10/10; “O score resume a qualidade da oferta. Não é uma garantia de preço ou disponibilidade.” Weights proposed only.
5. “Histórico de preço”: surface radius16 padding16, 7 dias/30 dias/90 dias default30, chart184, BRL axes/grid, solid chart-price2px, dashed median chart-reference, selected point8px and date/price tooltip. Example observations below; complete dataset determines median, not sample. Legend “Preço observado” / “Preço normal”; summary “Menor observado: R$ 289,90” / “Preço normal: R$ 376,50”; “Ver dados do histórico” accessible table. Missing observations show gaps, no synthesis.

| Data | Preço |
|---|---:|
| 04/11/2026 | 399,90 |
| 09/11/2026 | 379,90 |
| 14/11/2026 | 389,90 |
| 19/11/2026 | 369,90 |
| 24/11/2026 | 376,50 |
| 27/11/2026 | 349,90 |
| 30/11/2026 | 359,90 |
| 03/12/2026 | 289,90 |

6. “Combina com o que você procura?”; monitor Panelas para casa; CriterionChecklist:
   - ✓ Até R$ 350 / R$ 289,90
   - ✓ Pelo menos 20% abaixo do normal / 23% abaixo
   - ✓ Frete ou retirada grátis / Retirada grátis
   - ✓ Avaliação mínima de 4,5 / 4,8 de 5
   - ✗ Preferência por 6x sem juros / Disponível em 4x
   - ? Cashback / Não verificado
   Failed/unknown here are preferences, not mandatory. If hard fails revalidation mark no longer eligible, reason, no new push. Link “Editar meus critérios”.
7. “Compare em outras lojas”; “Preços para a mesma versão do produto.” Sorted verified totals: Havan Marília R$289,90 retirada grátis “Melhor preço verificado”; Amazon R$319,90 frete grátis; Mercado Livre R$329,90 + R$19,90 frete = R$349,80 total. Rows name, comparable total, condition, verification time, optional accessible external link. No alternatives: “Ainda não encontramos preços comparáveis em outras lojas.” Unknown shipping “Frete não verificado”, no comparable ranking.
8. “Esse achado foi útil?” equal buttons ThumbsUp “Gostei” / ThumbsDown “Não gostei”; selected soft colors aria-pressed. “Mostrar menos disso”, “Pausar monitoramento”. Less sheet “O que podemos melhorar?” options Não me interessa mais/Ainda está caro/Prefiro outra marca/Prefiro outras lojas/Recebo muitos achados parecidos; “Salvar preferência” toast “Preferência salva.” No silent hard criteria change. Shared pause dialog “Pausar para vocês dois?” / “Este monitoramento é compartilhado. Novos achados deixarão de ser procurados para ambos.” / “Pausar monitoramento” / “Cancelar”. Alternative “Silenciar só para mim” changes personal notification settings only.
9. Sticky primary52 “Abrir na loja” ExternalLink; caption “O preço pode mudar na loja.” Travel “Ver passagem”; delivery “Abrir no iFood”. No checkout.

States: loading image/price/evidence/chart skeleton disabled action; missing “Não encontramos este achado.” / “Voltar aos achados”; error “Não conseguimos carregar os detalhes.” / retry; offline cached historical prices, disable network mutations, link requires internet; expired “Essa oferta não está mais disponível.” CTA “Consultar na loja”; no history “Ainda estamos acompanhando este preço.”; partial render available sections and section-level explanation.

## 7. Monitor list
Route `/monitores`, BottomNav Monitores. Root H1 “Monitoramentos” / “O que estamos procurando por vocês.” + Plus IconButton; central create also available. Overview compact card padding16 with 2 columns divider “4 Ativos” / “1 Pausado” (counts from whole list; degraded active included). Chips Todos/Ativos/Pausados/Com atenção and person filter as feed.

MonitorCard samples:
- House “Panelas para casa” Casa · Cozinha, Ativo, Até R$350 · Economia ≥20%, Havan, Amazon e mais 1, Assim que encontrar, Ambos, 3 achados esta semana, Verificado há 20 min.
- Plane “Viagem para o Nordeste” Viagens · Passagens, Ativo, Até R$1.200 por pessoa, Resumo diário · 18h, Ambos.
- Utensils “Delivery com desconto”, Ativo, Entrega grátis · Até R$70, Só urgentes, Eu.
- Laptop “Monitor ultrawide”, Com atenção, “Uma fonte está indisponível.”
- House “Air fryer”, Pausado.
Menu Editar/Ver achados/Pausar or Reativar/Duplicar/Excluir. Tap edit, Ver achados filters by monitor ID. Delete dialog “Excluir monitoramento?” / “Ele deixará de procurar novos achados. Os achados anteriores continuarão no histórico.” / “Excluir” / “Cancelar”; explain shared impact.

States loading overview +3 cards skeleton; empty Radar “Vamos encontrar algo bom?” / “Crie um monitoramento para começar.” / “Criar monitoramento”; filtered “Nenhum monitoramento com esse filtro.”; error “Não conseguimos carregar seus monitoramentos.”; offline readable cache no fake changes; mutations spinner confirm after server.

## 8. Create/edit monitor (7 steps)
Routes `/monitores/novo?step=1`, `/monitores/[id]/editar?step=1`. No nav. Sticky AppHeader “Novo monitoramento” or “Editar monitoramento”; progress “Etapa 1 de 7 · Categoria”, track4px current/7. Body heading/description, sections24 fields16. Sticky back on steps2–7, “Continuar”; final “Começar a monitorar” or “Salvar alterações”. Keyboard must not obscure focused fields. Local draft per user/house; no activation until server confirmation. Dirty exit “Sair da configuração?” / “Seu rascunho pode ser retomado depois.” / “Salvar rascunho e sair”, “Descartar rascunho”, “Continuar editando”.

### Step 1 — Categoria
“O que você quer acompanhar?” / “Escolha uma categoria para começar.” 2-col cards ≥88, icon28, label16. Casa/Viagens/Comida/Eletrônicos/Moda/Lazer/Saúde/Outros. Single select, continue disabled until selected.

### Step 2 — Subcategoria
“Vamos ser mais específicos” / “Assim podemos procurar melhor.” Rows icon+label+radio ≥56. Casa: Cozinha/Eletrodomésticos/Móveis/Limpeza e organização/Decoração/Outros. Viagens: Passagens/Pacotes/Hotéis. Comida: Delivery/Mercado. Category change warns before resetting incompatible fields; preserve compatible.

### Step 3 — O que procurar
“O que estamos procurando?” Fields “Nome do monitoramento” placeholder “Ex.: Panelas para casa” required max60; “Produto ou objetivo da busca” placeholder “Ex.: Jogo de panelas Tramontina”; optional textarea “Descreva com suas palavras” max500 placeholder “Quero um jogo de panelas antiaderentes, de preferência Tramontina, por até R$ 350.” helper “Conte o que seria um bom achado para você.” If NLP implemented: “Sugerir critérios” → “Entendendo sua busca...” → “Entendemos que você procura:” editable chips Tramontina/Antiaderente/Até R$350 → “Usar sugestões”. Failure “Não conseguimos interpretar a descrição. Você pode configurar os critérios manualmente.” Free text context not verified criteria.

### Step 4 — Lojas
“Onde devemos procurar?” / “Escolha as lojas e sites que fazem sentido para esta busca.” Search “Buscar lojas”; group “Recomendadas para esta categoria”; sample Amazon Suportado, Havan Parcial, Mercado Livre Suportado, Magazine Luiza Experimental. Count “3 lojas selecionadas”. Row logo40 + name/status/checkbox/expand capabilities. Havan “A Havan permite verificar preço e disponibilidade, mas não todos os critérios de pagamento.” Unavailable disabled + reason. Experimental sheet “Esta fonte ainda está em testes. Algumas verificações podem falhar.” / “Selecionar mesmo assim”. “Adicionar outro site” opens flow preserving draft. At least one usable source.

### Step 5 — Critérios dinâmicos
“O que faz uma oferta valer a pena?” / “Defina seus limites e preferências. Você pode mudar tudo depois.” Model Criterion: id/type/value/requirement(required|preferred)/support(all|some|none)/supportingSourceIds/validationError. Unset ignored; required must pass; preferred improves score, not disqualify; configured optional criteria have Obrigatório/Preferência control. No need configure all fields.

#### Casa / produtos
- Preço e economia: CurrencyField “Preço máximo” e.g. R$350,00; “Considere o valor total da compra, incluindo frete quando aplicável.” “Desconto real mínimo” slider0–100 step5 + integer numeric alternative, e.g.20%; “Comparamos com o histórico, não apenas com o desconto anunciado pela loja.”
- Entrega: checkbox “Frete grátis”, “Aceitar retirada grátis” OR if both selected; “Prazo máximo de entrega” integer days optional.
- Qualidade e confiança: “Avaliação mínima” Sem mínimo/3,0/3,5/4,0/4,5/4,8; “Número mínimo de avaliações” integer optional e.g.100; “Apenas lojas oficiais”.
- Condições da oferta: “Cupom disponível”, “Cashback disponível”, “Mínimo de parcelas sem juros” optional e.g.6; “Marcas de preferência” searchable multi/tags Tramontina; “Marcas que quero evitar” exclusion tags.
- Unsupported cashback disabled, readable explanation “Nenhuma das lojas selecionadas permite verificar cashback.” / “Ver critérios suportados”. Partial installments “Disponível em 2 das 3 lojas selecionadas.” If required “Ofertas das demais lojas não poderão atender a esse critério.” / “Ver lojas compatíveis”.

#### Viagens — Passagens
“Como vocês querem viajar?”
- Origem e destino: “Saindo de” searchable multi São Paulo GRU/CGH, Campinas VCP, Marília MII; “Indo para” multi Recife REC, Maceió MCZ, Salvador SSA; “Qualquer destino” only supported sources.
- Quando viajar: Ida e volta/Só ida; Datas exatas/Datas flexíveis. Exact “Data de ida” / “Data de volta”; flexible “A partir de”, “Até”, “Duração da viagem” min/max nights, e.g.01–31/03/2027, 5–8 noites.
- Passageiros: steppers Adultos2/Crianças0/Bebês0, ages if required, validate combinations; “Classe” Econômica default/Econômica premium/Executiva/Primeira classe.
- Preço e condições: “Preço máximo por pessoa” R$1.200 incl mandatory taxes; “Até R$ 2.400,00 para 2 adultos” if computable. “Desconto real mínimo”20%, “Número máximo de escalas” Sem limite/Direto/Até1/Até2; “Bagagem de mão incluída”, “Bagagem despachada incluída”; optional “Companhias aéreas de preferência”.
- Compare same passenger profile, route/class/trip, baggage/taxes/dates conditions. Insufficient history => unknown discount.
- Hotéis replace flight fields with destino, check-in/out or flexible, hóspedes, quartos, preço máximo por diária/total, avaliação mínima, cancelamento grátis, café da manhã incluído. Pacotes combine origem/destino/datas/passageiros/duração/preço total or per person/bagagem/hospedagem/transfer if supported. No flight-only fields for hotel.

#### Comida — Delivery
“O que faz um pedido compensar?”
- Onde entregar: “Cidade” Marília – SP; “CEP de entrega” 00000-000 optional unless required. “Precisamos da região de entrega para verificar disponibilidade, taxas e prazos.” No unnecessary precise location.
- Preço e economia: “Valor máximo do pedido” R$70,00 incl fees/delivery; “Desconto real mínimo”20%; “Entrega grátis”.
- Preferências: “Tipo de cozinha” multi Hambúrguer/Pizza/Brasileira/Japonesa/Árabe/Italiana/Outros; “Tempo máximo de entrega”45min; “Avaliação mínima”4,5; “Restaurantes de preferência” tags; “Cupom disponível”.
- Account-specific coupons verified for intended recipient or unknown. ETA depends address/time. Expired/closed not urgent. Unknown fee not zero.

### Step 6 — Quem recebe e frequência
“Quem deve receber os achados?” Three cards Eu (blue), [Nome] (violet), Ambos (green), UserRound/UsersRound. Self relative to session. Pending partner disabled “Disponível quando o convite for aceito.”
“Com que frequência?” Radios:
- “Assim que encontrar” / “Um aviso a cada novo achado relevante.”
- “Resumo periódico” / “Reunimos as ofertas em um único aviso.” → “Enviar resumo a cada” 2/4/6/12h.
- “Resumo diário” / “Um resumo dos melhores achados do dia.” → “Horário do resumo” time suggested18:00.
- “Só urgentes” / “Apenas oportunidades com prazo curto ou urgência comprovada.”
“Horário silencioso” / “Respeitar meu horário silencioso”; show effective policy “Seus avisos respeitam o horário de 22h às 8h.” Monitor cannot bypass global restriction; shared “Cada pessoa recebe os avisos de acordo com suas próprias preferências.” “Limite diário” Usar limite pessoal/Definir limite para este monitoramento e.g.2. Stricter limit wins. Push disabled info “Você ainda não ativou as notificações. Os achados aparecerão normalmente no app.”

### Step 7 — Revisão
“Tudo certo para começar?” / “Vamos procurar exatamente o que você definiu.” Summary cards with Editar link: O que procurar (Panelas para casa, Casa > Cozinha, Jogo de panelas Tramontina); Onde procurar (Havan/Amazon/Mercado Livre); Critérios (Até R$350 obrigatório, 20% abaixo obrigatório, retirada ou frete grátis obrigatório, Tramontina preferência); Quem recebe (Ambos); Frequência (Assim que encontrar, Horários e limites individuais respeitados). “Alguns critérios não são verificáveis em todas as lojas selecionadas.” list affected sources/criteria. CTA “Começar a monitorar” or edit “Salvar alterações”. Success CircleCheck “Pode deixar com a gente!” / “Vamos procurar boas oportunidades para você.” / “Ver monitoramentos” / “Voltar aos achados”.

Wizard states: loading initial schema/category/source skeleton, preserve loaded steps, spinner final action; empty category “Ainda não há categorias disponíveis.” / “Criar categoria”; empty source “Nenhuma fonte disponível para esta busca.” / “Adicionar site”; error inline + banner preserve draft; offline “Você está offline. Seu rascunho está salvo.” editable cached fields, disable testing/submission; unsupported schema explain, no silent omission. Fade180, progress180, no swipe dependency.

## 9. Stores and websites
Routes `/lojas`, `/lojas/[id]`, `/lojas/adicionar`. BottomNav only catalog.

### 9A. Catalog
Header “Lojas e sites” / “Onde buscamos seus achados.” + Plus; search “Buscar loja ou site”; category chips Todas/Casa/Viagens/Comida/Eletrônicos. StoreRow min72, logo40, name/domain or capability, badge, chevron. At360 status wraps below name.

Illustrative: Amazon and Mercado Livre Suportado; Havan, Azul, Decolar Parcial; Google Flights Experimental; iFood Indisponível. Backend determines actual statuses. Sheet “Entenda os níveis de suporte”: Suportado “Fonte com integração estável para os critérios indicados.”; Parcial “Alguns dados ou critérios não estão disponíveis.”; Experimental “Fonte em testes, sujeita a falhas.”; Indisponível “Não conseguimos monitorar esta fonte no momento.” Card “Não encontrou sua loja?” / “Adicione o endereço de um site para testar.” / “Adicionar site”.

### 9B. Source detail
Header store name; logo64/domain/status. “O que conseguimos verificar” CapabilityList applicable price, availability, history, shipping, ratings, official seller, coupons, cashback, installments. “Monitoramentos que usam esta fonte” names. “Última verificação” timestamp or “Ainda não verificada”. “Ver site”, “Ver saúde da fonte”. Custom “Remover fonte” handles dependencies first.

### 9C. Add site URL
“Vamos testar um novo site” / “Cole o endereço de uma loja ou página de ofertas que você quer acompanhar.” Field “Endereço do site” placeholder https://www.exemplo.com.br/ofertas, optional “Colar”. Helper “De preferência, use uma página que mostre produtos ou preços.” CTA “Testar site”. Absolute HTTP/HTTPS only; server-side validation, reject local/private/unsafe destinations, no credentials in URL.

### 9D. Testing
Search icon, “Conhecendo este site...” actual stages “Verificando o endereço”, “Acessando a página”, “Procurando ofertas”, “Analisando os dados disponíveis”. Completed check, current spinner, future neutral. “Cancelar”. No fake progress/results.

### 9E. Preview
“Encontramos estas ofertas” / name + domain / “3 ofertas detectadas”. Cards thumbnail/title/observed price/availability if known. “O que conseguimos identificar”: Preço/Nome/Imagem Atendido; Frete Não verificado; Histórico Ainda indisponível. Experimental badge; “O teste funcionou, mas ainda não sabemos se este site poderá ser monitorado regularmente.” CTA “Salvar site” / “Testar outro endereço”.

### 9F. Failure
CircleAlert “Não conseguimos ler as ofertas”. Contextual “Este endereço exige login.” / “O site não permite acesso automatizado.” / “Não encontramos preços nesta página.” / “A página demorou muito para responder.” Suggest “Tente o endereço de uma categoria ou de uma página de produtos.” “Tentar outro endereço” / “Voltar às lojas”. No bypass restrictions.

States catalog loading six skeleton rows; empty “Nenhuma fonte cadastrada.” / “Adicionar site”; filtered “Não encontramos lojas com esse nome.”; error “Não conseguimos carregar as lojas.”; offline cached catalog read-only, no testing/adding.

## 10. Category tree
Route `/ajustes/categorias`, header “Categorias” + Plus, “Organize as buscas do jeito que faz sentido para a rotina de vocês.” Root + one sublevel. Root rows min56 expand44/icon24/name/count/menu; child indent24 min48/name/count/menu. Example Viagens (Passagens, Pacotes, Hotéis); Comida (Delivery, Mercado); Casa (Cozinha, Eletrodomésticos, Móveis, Limpeza e organização); Eletrônicos (Computadores, Celulares, Acessórios). Expanded footer “+ Adicionar subcategoria”.

Sheet “Nova categoria” / “Editar categoria”, “Nome”, allowed Lucide icon picker44 targets selected border. For subcategory choose parent and schema Produtos/Passagens/Hotéis/Pacotes/Delivery. Never infer schema from name alone. “Salvar” / “Cancelar”. Actions Renomear/Mover/Adicionar subcategoria/Excluir. Dependency dialog “Esta categoria tem 3 monitoramentos.” / “Mover monitoramentos para outra categoria” / “Cancelar”. No orphaning; historical categories remain meaningful. Accessible move alternative to drag.

States loading five skeleton rows; empty “Organize seus achados” / “Criar categoria”; error “Não conseguimos carregar as categorias.”; offline cache readable no mutations. Expand/collapse180, reduced motion immediate.

## 11. Personal notification settings
Route `/ajustes/notificacoes`. Header “Notificações” / “Você decide quando quer ser avisado.” No bottom nav; explicit save action.

1. Current member avatar/UserRound in self color “Minhas preferências” / “Estas configurações valem apenas para você.” Never edit spouse personal prefs without authorization.
2. Device permission card: “Notificações ativadas neste aparelho” success; “Notificações desativadas” warning; “Permissão concedida, aparelho desconectado” warning. CTA “Ativar notificações” / “Reconectar aparelho” / denied “Como ativar”.
3. Global prefs switch “Receber notificações” / “Desative para acompanhar seus achados apenas pelo app.” Field “Frequência máxima”: Conforme cada monitoramento/No máximo a cada 2 horas/No máximo a cada 4 horas/Apenas um resumo diário/Só urgentes; conditional daily time. “Limite de avisos por dia” Sem limite/1/2/3/5/10/Personalizado, default suggested5. “Resumos agrupados contam como um único aviso.”
4. Quiet hours switch “Horário silencioso” recommended enabled22:00–08:00. Fields “Das” and “Até”, two columns if fit else stack at360. Checkbox “Permitir achados urgentes nesse período” default false; “Somente ofertas com urgência comprovada. O limite diário continua valendo.”
5. Privacy switch “Mostrar detalhes na tela de bloqueio” proposed default enabled. Disabled sends generic “Você tem um novo achado” / “Abra o Achados para ver os detalhes.” OS may independently hide content; app controls payload not OS settings.
6. Preview “Como você vai receber” segmented Individual/Urgente/Resumo; respects privacy. Individual Achados · agora / “Panelas Tramontina por R$ 289,90” / “23% abaixo do normal na Havan Marília.” Caption “A aparência pode variar conforme o aparelho.” BellRing “Enviar teste para este celular”.
7. Sticky “Salvar preferências” disabled when unchanged; explicit save, toast “Preferências salvas.” Warn before leaving dirty.

States loading skeleton settings/preview; empty no preferences -> defaults without pretending saved; error “Não conseguimos salvar suas preferências.” preserve; offline draft local, disable submit/test.

## 12. Digest and notification history
Routes `/resumos/[id]`, `/ajustes/notificacoes/historico`.

### 12A. Digest
Header “Seu resumo”; CalendarClock icon; H1 “3 achados que valem a pena”; period “Hoje · 8h às 18h”; “Encontramos oportunidades em 3 categorias.” optional “2 são para vocês dois.” No default sum of potential savings. Sections Casa (Panelas Tramontina R$289,90 23%), Viagens (São Paulo → Recife R$798,00 por pessoa 31%), Comida (Combo de hambúrguer R$49,90 29%) compact OfferCards. CTA “Ver todos os achados”. Historical snapshot, expired since dispatch remains visible as “Oferta encerrada”.

### 12B. History
Header “Histórico de notificações” / “Marcar todas como lidas”; filters Todas/Individuais/Urgentes/Resumos. Date group “Hoje, 03 de dezembro”: 18h00 Resumo “3 achados para vocês” / “Casa, Viagens e Comida”; 14h32 Individual “Panelas por R$ 289,90”; 12h10 Urgente “Delivery com entrega grátis”. Unread dot + semibold + accessible “Não lida”; read normal. Dispatch status if relevant; don't claim displayed without signal. Current member only by default. Individual/urgent opens detail, digest opens digest; open marks read; mark-all requires confirmed or rollback.

States loading6 rows/digest skeleton; empty history “Você ainda não recebeu notificações.” / “Quando aparecer algo bom, os avisos também ficarão registrados aqui.”; empty digest “Nenhum achado disponível neste resumo.”; error “Não conseguimos carregar seus avisos.”; offline cached read, no false sync; missing “Este resumo não está mais disponível.” / “Ver achados”.

## 13. Household and devices
Route `/ajustes/casa`, header “Casa e dispositivos”.

1. Household surface House + “Nossa casa” + “2 membros”, optional “Editar nome”. Member rows example Guilherme “Você” self, Giovanna “Membro da casa” partner (actual member names from auth). Single member “Convidar outra pessoa”; pending email/status “Convite pendente”, “Reenviar convite”, “Cancelar convite”. Removal confirmed and authorized; explain shared monitor ownership.
2. “Meus aparelhos” DeviceRows: Smartphone “Meu iPhone” / “Este aparelho” / “Conectado” / “Última atividade: agora”; “Celular Android” / “Desconectado” / “Última atividade: 20/11/2026”. Actions “Enviar teste”, “Renomear”, “Desconectar”. Status Conectado/Permissão negada/Inscrição expirada/Desconectado/Não verificado. Valid backend subscription ≠ online device.
3. “Aparelhos de [nome]” only allowed information, e.g. “1 aparelho conectado”; no subscription endpoints, no revoking other member. Test other device only with explicit consent/auth support.
4. Test “Enviar teste” → “Enviando...” → service accepted “Notificação de teste enviada.” / “Confira se ela apareceu no seu celular.”; failure “Não conseguimos enviar o teste.” Payload “Tudo certo por aqui!” / “Este é um aviso de teste do Achados.” Rate limit, do not count manual test in normal daily cap.

States loading household/device skeletons; empty devices “Nenhum aparelho conectado” / “Ativar notificações neste aparelho”; error “Não conseguimos carregar sua casa.”; offline cached read, no invite/test.

## 14. System health
Route `/ajustes/saude`, header “Saúde do sistema”. Transparent for nontechnical users.

Overview: Healthy CircleCheck “Tudo funcionando” / “As fontes estão sendo verificadas normalmente.” / “Última atualização: hoje às 14h35”; degraded TriangleAlert “Algumas fontes precisam de atenção” / “Continuamos procurando nas demais lojas.”; failure CircleAlert “Buscas temporariamente interrompidas” / “Não conseguimos verificar as fontes agora.” Actual health determines status.

Metrics two columns examples 5 de 7 Fontes operacionais; Há 8 min Última busca; 4 Monitores ativos; 1 Fonte com falhas.

“Situação das fontes” expandable HealthStatusRows: Amazon Operacional “Última verificação: 14h27”; Havan Com atraso “Última verificação: 12h05” expanded “Algumas verificações demoraram mais que o esperado.” / “Próxima tentativa: 15h00”; Google Flights Falha temporária “Não foi possível consultar preços.”; iFood Indisponível “Esta fonte ainda não está disponível.” Authorized “Verificar novamente” respects rate limits/scheduler.

“Limites de uso”: known quotas only, e.g. “Consultas da fonte de viagens” 320 / 500 neste mês. Progress primary0–79%, warning80–99%, danger exhausted; numeric values and labels. “Limite atingido” / “Novas verificações serão feitas quando a cota estiver disponível.” Renewal only if known; unknown “Limite não informado pela fonte.”

Collapsed “Detalhes técnicos”: source id, last success/attempt, sanitized code, scheduler state; never expose API keys, tokens, endpoints, sessions, backend credentials.

States loading overview/rows skeleton; empty “Nenhuma fonte está sendo monitorada.” / “Criar monitoramento”; error “Não conseguimos consultar a saúde do sistema.” never default healthy; offline “Não é possível verificar o sistema agora.” cached health with timestamp.

## 15. Settings root (support screen)
Route `/ajustes`, header “Ajustes”, BottomNav active Ajustes. Profile card avatar/name/email/house. “Preferências”: Bell Notificações, Shapes Categorias, Palette Aparência. “Sua casa”: UsersRound Casa e dispositivos, Smartphone Instalar aplicativo. “Informações”: History Histórico de notificações, Activity Saúde do sistema, Shield Privacidade, Info Sobre o Achados. Footer “Sair da conta” + build version. Rows ≥56 icon20 chevron16. Appearance “Tema” Sistema/Claro/Escuro default System; persist local optionally sync per-member. Logout detach/revoke appropriate subscription, clear authenticated caches/private house data, return login.

## 16. Cross-screen acceptance criteria
Test 390×844, 360×800, 430×932, desktop ≥1024; light/dark/system; font default/125%/200% where applicable. No horizontal overflow, bottom controls don't hide final row, keyboard doesn't cover focused inputs, chips horizontal scroll, long names/prices wrap, wizard survives back, unsupported criteria readable, cached prices historical, expired cannot newly urgent, support backend-derived, feedback personal, shared mutations explain impact, keyboard for critical actions, icon-only accessible names, reduced motion.

Manual PWA: install real iPhone/Safari and Android/Chrome; installed push permission, denied/revoked OS, expired subscription, magic link after install, lock screen deep link, offline/reconnect, sign-out/account switching. WCAG and real-device behavior not yet validated.

## 17. Brand assets and system notifications

### 17.1 Icon
Magnifying glass + small four-point sparkle; procurar + encontrar. No currency, percent, cart, coupon clichés. Background #12634F, foreground #FFFFFF, sparkle #BFEAD9. Master512×512; circle center224,224 radius98 stroke36; handle294,294 to358,358 stroke36 round; sparkle center352,160 half-width/height36 curved points. Standard opaque square OS masks; maskable all important foreground inside center256,256 radius204.8, no baked corners. Exports `/icons/icon-192.png`, `/icons/icon-512.png`, `/icons/icon-maskable-192.png`, `/icons/icon-maskable-512.png`, `/icons/apple-touch-icon-180.png`, `/icons/favicon.svg`, `/icons/notification-badge-96.png`. Notification badge monochrome silhouette transparent. See assets/icons/.

### 17.2 Splash
Full viewport light #F4F7F4 dark #101A15; centered icon88 gap20, Achados display, gap8 “O que vale a pena, encontra você.” Fade180, no mandatory delay/fake progress; accessible indicator if startup longer. Error “Não conseguimos abrir o Achados.” / “Tentar novamente”. Native splash OS/browser-controlled, use manifest background_color/theme_color/icons, no guarantee exact appearance.

### 17.3 Push payloads
| Type | title | body | url |
|---|---|---|---|
| Individual | Panelas Tramontina por R$ 289,90 | 23% abaixo do normal na Havan Marília. | /achados/offer-001 |
| Urgente | Só até 21h: delivery por R$ 49,90 | 29% abaixo do normal. Entrega grátis. | /achados/offer-003 |
| Resumo | 3 achados para vocês | Panelas, passagens e delivery com bons preços. | /resumos/digest-001 |
| Private | Você tem um novo achado | Abra o Achados para ver os detalhes. | Authorized destination |

Urgent expiry verified, never score-only or fake deadline; doesn't override OS Focus. Essential first due truncation; icon Achados; rich image optional not essential. OS owns app name/time/stacking/sound/focus/privacy/clipping/actions; no custom colors/buttons guarantee. Previews illustrative, not actual screenshots of OS push.
