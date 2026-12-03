# Achados — Design Direction
Version: 1.0

## Naming
Nome provisório: Achados. Tagline: O que vale a pena, encontra você.

Alternativas:
- Garimpo — transmite descoberta de oportunidades.
- Valeu — brasileiro, curto e associado a boas decisões.
- Radarê — remete a monitoramento, com personalidade.

Recomendação: manter Achados. Disponibilidade de marca e domínio ainda não verificada.

## Direction A — Verde Cotidiano (selected)
Personalidade: amigável, confiável, inteligente, discreto, doméstico e brasileiro.
- Fundo levemente esverdeado, superfícies brancas, verde profundo como cor de marca.
- Bordas suaves, sombras discretas, fotografias sem poluição visual, ícones outline.
- Tipografia moderna, humanista, legível; dark mode em tonalidades esverdeadas.
- A simplicidade de um organizador pessoal, a clareza de um app financeiro, a familiaridade de um app nativo.
- Paleta: #F4F7F4, #12634F, #DDF2E8, #182923, #A85217.

## Direction B — Radar Inteligente
- Fundo cinza azulado, índigo como marca, cards mais compactos, maior presença de gráficos e indicadores.
- Aparência de ferramenta analítica, precisa e tecnológica.
- Paleta: #F5F6FA, #4946AC, #E8E8F4, #202438, #087654.
- Trade-off: adequada a usuários avançados, menos acolhedora para uso cotidiano de um casal.

Recomendação: A, incorporando clareza analítica da B nos gráficos, históricos e indicadores. O app deve parecer um organizador da vida doméstica, não um marketplace ou ferramenta de investimentos.

## Design principles
1. Economizar dinheiro, não consumir mais.
2. Evidência antes de persuasão.
3. Nenhum senso artificial de urgência.
4. Poucas notificações, muita relevância.
5. Preferências individuais dentro de uma casa compartilhada.
6. Toda recomendação precisa ser explicável.
7. Critérios não verificados nunca são apresentados como cumpridos.
8. Interface funciona sem conexão quando houver cache.

## Visual hierarchy of an offer
1. Preço atual.
2. Percentual abaixo do preço normal.
3. Nome e imagem do produto.
4. Loja e condições.
5. Motivo da recomendação.
6. Destinatário.
7. Score (informativo, não protagonista).

## Discount terminology
“23% abaixo do normal”: desconto calculado a partir de histórico comparável.
“36% anunciado pela loja”: desconto informado pelo estabelecimento. Nunca usar como equivalentes.

Exemplo ilustrativo: preço atual R$ 289,90; preço normal R$ 376,50; preço de referência da loja R$ 449,90; desconto real 23%; desconto anunciado 36% (arredondados).
Preço normal: mediana dos preços comparáveis observados nos últimos 30 dias, desde que exista amostragem suficiente. Comparações respeitam variante, quantidade, condição, moeda e condições de pagamento. Incluir frete quando conhecido e comparável. Sem histórico suficiente: “Estamos conhecendo o preço deste produto.”

## Persona identity
Eu: azul. Ela: violeta. Ambos: verde. Internamente usar IDs dos membros. “Eu” é relativo ao usuário autenticado. Permitir exibir nome do outro membro. Nunca depender exclusivamente de cores: texto e ícone em conjunto.

## UI writing
Curta, clara, calorosa, sem exageros promocionais.
Preferir: “Encontramos algo que vale a pena.”, “Você está em dia!”, “Vamos continuar procurando.”, “Esse preço mudou.”, “Este critério ainda não pode ser verificado.”
Evitar: “OFERTA IMPERDÍVEL!!!”, “CORRA AGORA!”, “ERRO 500”, “Você perdeu essa oportunidade!”.

## Technical foundations
- Next.js App Router, TypeScript, Tailwind CSS + CSS custom properties, Lucide, Plus Jakarta Sans (Google Fonts), gráficos SVG responsivo ou Recharts.
- Locale pt-BR, moeda BRL, timezone America/Sao_Paulo.
- Viewport 390×844 CSS px, mínimo 360px; fonte base 16px; alvos interativos ≥44×44px.
- Temas System (default), Light, Dark.
- WCAG 2.2 AA como objetivo: contraste texto comum 4.5:1, texto grande e elementos visuais necessários 3:1, foco visível, reduced motion, nomes acessíveis, status não só por cor. Validar na implementação (não é certificação).

## Layout rules
Padding horizontal 16px, gap conteúdo 16px, seções 24px, bottom nav 64px + safe-area. Usar safe-area-inset-top/bottom, min-height:100dvh, viewport-fit=cover. Não fixar altura do notch ou home indicator. Um scroll vertical principal; sheets/dialogs podem ter scroll interno. A 360px manter fonte 16px, quebrar texto, empilhar campos, scroll horizontal de chips, sem overflow horizontal de página.

## Non-goals
Carrinho, checkout, marketplace, catálogo de cupons, mecânicas de engajamento infinito, urgência artificial, anúncios, gamificação que estimula gastos.

## Implementação
JSON é a fonte de verdade. Gerar --app-{token} para cores e expor ao Tailwind v4 via @theme inline. Exemplo:

```css
@import "tailwindcss";
:root { --app-background: #F4F7F4; --app-surface: #FFFFFF; --app-primary: #12634F; --app-on-primary: #FFFFFF; --app-text-primary: #182923; --app-text-secondary: #52645B; --app-border: #DCE5DE; }
[data-theme="dark"] { --app-background: #101A15; --app-surface: #17241E; --app-primary: #79D8B4; --app-on-primary: #102A21; --app-text-primary: #E6F0EA; --app-text-secondary: #B0C2B7; --app-border: #30443A; }
@theme inline {
  --color-background: var(--app-background);
  --color-surface: var(--app-surface);
  --color-primary: var(--app-primary);
  --color-on-primary: var(--app-on-primary);
  --color-text-primary: var(--app-text-primary);
  --color-text-secondary: var(--app-text-secondary);
  --color-border: var(--app-border);
  --font-sans: "Plus Jakarta Sans", system-ui, sans-serif;
}
```
Gerar também as demais variáveis de tokens.json. Bordas decorativas e elementos desabilitados não devem ser usados para texto informativo. Verificar contraste, teclado, zoom, leitores de tela e aparelhos reais.
