# Achados — pacote de design para Claude Code

## Como usar
Extraia o ZIP na raiz do repositório. A pasta `design/` contém a documentação de produto e interface, protótipo e referências. Use o prompt em `CLAUDE_CODE.md` para iniciar o trabalho.

## Ordem de leitura
1. `DESIGN.md` — direção Verde Cotidiano, naming, princípios, hierarquia e terminologia.
2. `tokens.json` — fonte de verdade visual (claro/escuro, tipografia, layout, movimento).
3. `components.md` — contratos, variantes, props, estados.
4. `flows.md` — rotas, diagramas Mermaid e regras de navegação/notificações.
5. `screens.md` — especificação das 14 telas, tela de ajustes, estados, assets e critérios de aceitação.
6. `prototype.html` — protótipo original autônomo (HTML + Tailwind CDN + JS + fallback CSS).
7. `mockups/` e `assets/` — referências estéticas e arquivos de marca.

## Precedência
Tokens governam aparência; screens governam layouts, microcopy e estados; flows governam navegação e regras; components governam contratos compartilhados. Mockups e protótipo são referências, não fontes normativas. Exemplos de loja, preço, score, histórico, cotas e suporte não são dados reais. A mediana de 30 dias, até dois membros, score, horários e limites são decisões propostas, revisáveis.

## Observações sobre a consolidação
Os Markdown foram reconstruídos e reorganizados a partir das especificações entregues no chat; não são transcrições literais de cada bloco. Mantêm as decisões e os 14 fluxos. O JSON de cores foi conferido contra o HTML original. Não há PRD/arquitetura full-stack, modelo de dados definitivo, integrações reais, algoritmo definitivo ou roadmap técnico; esses eram documentos recomendados, não produzidos na conversa.

O protótipo é demonstrativo: dados mockados, navegação local, tema e formulários; sem backend/auth/push/scraping real. Os testes anteriores relatados usaram Chromium em 390 e 360px com localStorage simulado. Não foram repetidos nesta consolidação. WCAG completa e instalação em aparelhos reais pendentes. Tailwind/fontes podem depender de conexão.

Mockups gerados apresentam divergências (thumbnail grande, ícones/cores diferentes, score muito destacado, botão + ausente em algumas imagens, preço normal riscado no detalhe, chart ilustrativo). Não copiar essas divergências. Quatro telas foram recortadas da prancha de sete e têm menor resolução. Os assets de ícone e splash foram reconstruídos geometricamente conforme a especificação, e as variantes de lock screen são prévias esquemáticas. Imagens de pessoas geradas por engano foram excluídas.

Os status do catálogo são exemplos, não suporte verificado. O achado de iFood pode ser histórico/mock; uma fonte indisponível não deve originar uma nova oferta verificada. Nomes e disponibilidade de marca não verificados.
