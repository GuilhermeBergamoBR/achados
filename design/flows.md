# Achados — Navigation and User Flows
Version: 1.0

## 1. Route map
- Public: `/entrar`, `/auth/confirmar`, `/convite/[token]`
- Setup: `/configuracao/instalar`, `/configuracao/notificacoes`, `/onboarding`
- Main: `/achados`, `/achados/[id]`, `/monitores`, `/monitores/novo`, `/monitores/[id]/editar`, `/lojas`, `/lojas/[id]`, `/lojas/adicionar`, `/ajustes`
- Settings: `/ajustes/categorias`, `/ajustes/notificacoes`, `/ajustes/notificacoes/historico`, `/ajustes/casa`, `/ajustes/saude`, `/ajustes/aparencia`, `/ajustes/instalacao`
- Push: `/achados/[id]`, `/resumos/[id]`
- Default authenticated: `/achados`

## 2. Global navigation
```mermaid
flowchart TD
 App[Achados] --> Feed[Achados]
 App --> Monitors[Monitores]
 App --> Create[Criar +]
 App --> Stores[Lojas]
 App --> Settings[Ajustes]
 Feed --> Detail[Detalhe do achado]
 Feed --> Filters[Filtros]
 Monitors --> Edit[Editar monitoramento]
 Monitors --> MonitorActions[Pausar ou excluir]
 Create --> Wizard[Novo monitoramento]
 Stores --> StoreDetail[Detalhes da fonte]
 Stores --> AddStore[Adicionar site]
 Settings --> Categories[Categorias]
 Settings --> Notifications[Notificações]
 Settings --> History[Histórico]
 Settings --> Household[Casa e dispositivos]
 Settings --> Health[Saúde do sistema]
 Settings --> Appearance[Aparência]
 Settings --> Installation[Instalação]
 History --> Detail
 History --> Digest[Resumo agrupado]
 Digest --> Detail
```
Botão + é ação central de criação, não aba.

## 3. Authentication and household setup
```mermaid
flowchart TD
 Start[Abrir Achados] --> Session{Sessão válida?}
 Session -->|Sim| Setup{Onboarding concluído?}
 Session -->|Não| Login[Informar e-mail]
 Login --> Send[Enviar link mágico]
 Send --> Inbox[Verifique seu e-mail]
 Inbox --> Validate{Link válido?}
 Validate -->|Não| Retry[Solicitar novo link]
 Retry --> Login
 Validate -->|Sim| Home{Já pertence a uma casa?}
 Home -->|Sim| Setup
 Home -->|Não| Create[Criar casa]
 Create --> Invite[Convidar outra pessoa]
 Invite -->|Enviar convite| Pending[Convite pendente]
 Invite -->|Agora não| Install[Guia de instalação]
 Pending --> Install
 Setup -->|Sim| Feed[Achados]
 Setup -->|Não| Install
 Install --> Installed{App instalado ou compatível?}
 Installed -->|Sim| Permission[Pré-permissão de push]
 Installed -->|Não ou adiado| Onboarding[Interesses e primeiro monitor]
 Permission --> SystemPrompt[Permissão do sistema]
 SystemPrompt -->|Permitida| Subscribe[Registrar dispositivo]
 SystemPrompt -->|Negada| Denied[Orientar pelos ajustes]
 Subscribe --> Onboarding
 Denied --> Onboarding
 Onboarding --> Feed
```
Magic links single-use, expiram; preservar destino. Convite opcional e aceitação explícita. Casa até dois membros ativos. Feed sem push; instalação e push não obrigatórios para browsing; não repetir prompt negado.

## 4. Spouse invitation
```mermaid
flowchart TD
 Member[Casa e dispositivos] --> Invite[Convidar]
 Invite --> Email[Informar e-mail]
 Email --> Send[Enviar convite]
 Send --> Waiting[Convite pendente]
 Waiting --> Resend[Reenviar]
 Waiting --> Revoke[Cancelar convite]
 Link[Abrir link do convite] --> Auth[Autenticar]
 Auth --> Valid{Convite válido?}
 Valid -->|Não| Error[Convite expirado ou inválido]
 Valid -->|Sim| Confirm[Entrar nesta casa?]
 Confirm -->|Aceitar| Joined[Membro vinculado]
 Confirm -->|Recusar| End[Convite não aceito]
 Joined --> Setup[Instalação e notificações]
 Setup --> Personal[Preferências individuais]
 Personal --> Feed[Achados]
```

## 5. PWA installation and Web Push
```mermaid
flowchart TD
 Start[Guia de instalação] --> Standalone{Standalone?}
 Standalone -->|Sim| Capability{Push suportado?}
 Standalone -->|Não| Platform{Plataforma}
 Platform -->|iPhone Safari| IOS[Compartilhar e adicionar]
 Platform -->|Android Chrome| Android[Instalar aplicativo]
 Platform -->|Outra| Instructions[Instruções compatíveis]
 IOS --> Reopen[Abrir pelo ícone instalado]
 Android --> Reopen
 Instructions --> Reopen
 Reopen --> Standalone
 Capability -->|Não| Unsupported[Push indisponível]
 Capability -->|Sim| Permission{Permissão atual}
 Permission -->|default| Pre[Pré-permissão]
 Permission -->|denied| Denied[Orientar pelos ajustes]
 Permission -->|granted| Subscribe[Verificar inscrição push]
 Pre -->|Ativar| Native[Solicitar permissão nativa]
 Pre -->|Agora não| App[Continuar no app]
 Native -->|Negada| Denied
 Native -->|Permitida| Subscribe
 Subscribe -->|Sucesso| Success[Dispositivo conectado]
 Subscribe -->|Falha| Retry[Tentar novamente]
 Retry --> Subscribe
 Success --> App
 Denied --> App
 Unsupported --> App
```
Feature detection + standalone. iOS exige app instalado na Tela de Início para Web Push. Solicitar permissão de interação direta. Android beforeinstallprompt só quando evento disponível; senão manual. Nunca simular sucesso. Rechecar permissão no foco. Granted não garante PushSubscription válida. Tratar sessão magic-link entre navegador e instalado.

## 6. Monitor creation and editing
```mermaid
flowchart TD
 Entry[Novo monitoramento] --> S1[1. Categoria]
 Template[Sugestão do onboarding] --> Prefill[Preencher rascunho]
 Prefill --> S1
 S1 --> S2[2. Subcategoria]
 S2 --> S3[3. O que procurar]
 S3 --> NLP{Descrição livre?}
 NLP -->|Sim| Suggest[Interpretar e sugerir critérios]
 Suggest --> Confirm[Revisar sugestões]
 Confirm --> S4[4. Lojas e sites]
 NLP -->|Não| S4
 S4 --> S5{5. Critérios}
 S5 --> Product[Casa e produtos]
 S5 --> Travel[Viagens]
 S5 --> Delivery[Delivery]
 Product --> Capabilities[Validar capacidades das fontes]
 Travel --> Capabilities
 Delivery --> Capabilities
 Capabilities --> Compatible{Configuração viável?}
 Compatible -->|Não| Fix[Ajustar lojas ou critérios]
 Fix --> S4
 Compatible -->|Sim| S6[6. Destinatários e frequência]
 S6 --> S7[7. Revisão]
 S7 --> Submit[Começar a monitorar]
 Submit --> Saved{Salvo com sucesso?}
 Saved -->|Sim| Success[Monitoramento criado]
 Saved -->|Não| Error[Preservar rascunho e tentar novamente]
 Error --> S7
 Success --> Monitors[Lista de monitoramentos]
```
7 etapas; descrição/interpretação opcional; template preenche, sempre editável. Validar cada passo, voltar preserva entradas válidas/inválidas, autosave local por usuário, draft não ativo, limpar após sucesso, avisar antes de descartar. Editar reutiliza wizard e CTA “Salvar alterações”.

## 7. Offer detail and feedback
```mermaid
flowchart TD
 Feed[Feed] --> Detail[Detalhe do achado]
 Push[Notificação individual] --> Detail
 Detail --> Evidence[Preço e evidências]
 Evidence --> Compare[Comparação entre lojas]
 Detail --> Open[Abrir na loja]
 Detail --> Like[Gostei]
 Detail --> Dislike[Não gostei]
 Detail --> Less[Menos disso]
 Detail --> Pause[Pausar monitoramento]
 Less --> Reasons[Selecionar motivo]
 Reasons --> Preferences[Salvar preferência individual]
 Pause --> Confirm{Monitoramento compartilhado?}
 Confirm -->|Sim| Dialog[Confirmar impacto para ambos]
 Confirm -->|Não| Paused[Monitoramento pausado]
 Dialog -->|Confirmar| Paused
 Dialog -->|Cancelar| Detail
```
Validar links externos; preservar scroll/filtros; expirado histórico; preço com timestamp; feedback pessoal; pausa compartilhada impacta ambos; não alterar preferências do outro silenciosamente.

## 8. Add custom source
```mermaid
flowchart TD
 Catalog[Lojas e sites] --> Add[Adicionar site]
 Add --> URL[Colar URL]
 URL --> Validate{URL válida?}
 Validate -->|Não| Invalid[Explicar formato aceito]
 Invalid --> URL
 Validate -->|Sim| Test[Testar fonte]
 Test --> Result{Ofertas detectadas?}
 Result -->|Sim| Preview[Prévia das ofertas]
 Preview --> Limits[Capacidades e limitações]
 Limits --> Save[Salvar fonte]
 Save --> Catalog
 Result -->|Não| Failure[Explicar falha]
 Failure --> Suggest[Experimentar URL alternativa]
 Suggest --> URL
 Failure --> Cancel[Voltar ao catálogo]
```
HTTP/HTTPS apenas, validação/normalização servidor, rejeitar local/privado/redirecionamentos inseguros, bloquear SSRF/DNS rebinding, respeitar restrições de acesso. Teste não garante suporte. Desconhecido não suportado. Não contornar login/CAPTCHA/anti-bot. Experimental exige confirmação explícita.

## 9. Notifications and digests
```mermaid
flowchart TD
 Match[Oferta atende aos critérios] --> Recipients[Destinatários]
 Recipients --> Personal[Preferências individuais]
 Personal --> Allowed{Notificações permitidas?}
 Allowed -->|Não| FeedOnly[Disponível no feed]
 Allowed -->|Sim| Quiet{Horário silencioso?}
 Quiet -->|Sim| Exception{Exceção urgente habilitada?}
 Exception -->|Não| Queue[Adiar envio]
 Exception -->|Sim| Limit{Limite diário atingido?}
 Quiet -->|Não| Limit
 Limit -->|Sim| Suppress[Suprimir push e manter no feed]
 Limit -->|Não| Frequency{Frequência configurada}
 Frequency -->|Instantâneo| Individual[Push individual]
 Frequency -->|Intervalo| Batch[Acumular resumo]
 Frequency -->|Diário| Batch
 Frequency -->|Só urgentes| Urgent{Urgência comprovada?}
 Urgent -->|Sim| Individual
 Urgent -->|Não| FeedOnly
 Queue --> Revalidate[Revalidar na próxima janela]
 Batch --> Revalidate
 Revalidate --> Eligible{Ainda elegível?}
 Eligible -->|Não| FeedOnly
 Eligible -->|Sim| SendCheck[Rever permissões e limites]
 SendCheck -->|Permitido| Dispatch[Enviar individual ou resumo]
 SendCheck -->|Bloqueado| FeedOnly
 Individual --> Detail[Detalhe]
 Dispatch --> Destination{Tipo de push}
 Destination -->|Individual| Detail
 Destination -->|Resumo| Digest[Resumo agrupado]
 Digest --> Detail
```
Preferências por membro; restrição mais estrita prevalece. Quiet hours exceção urgente explícita, score sozinho não é urgência. Limite diário conta mensagens despachadas por membro, não por dispositivo ou número de ofertas no resumo. Deduplicar por destinatário, identidade comparável e mudança relevante de preço/condição. Agrupar ofertas coincidentes de múltiplos monitores. Revalidar atrasados/agrupados; expirados fora de novos pushes. Silenciar não esconde feed. Despacho idempotente. Não afirmar entrega real sem evidência.

## 10. Deep links
Individual/urgente `/achados/{offerId}`; digest `/resumos/{digestId}`. Se login necessário, preservar rota interna e restaurar; indisponível: erro contextual + “Voltar aos achados”.

## 11. Navigation persistence
Feed filtros na URL e scroll restaurado; abas preservam estado na sessão, aba ativa pode voltar ao topo. Wizard mantém draft, confirma saída dirty, sem bottom nav. Voltar do navegador/hardware fecha sheet primeiro quando representado no histórico. Push abre deep link e foca cliente existente quando suportado, sem janelas duplicadas.

## 12. Permission and capability hierarchy
1. Auth e acesso à casa.
2. Monitor ativo.
3. Critérios obrigatórios.
4. Capacidades verificadas.
5. Destinatários.
6. Permissões pessoais.
7. Frequência do monitor.
8. Quiet hours e limites.
9. Deduplicação.
10. Revalidação final.

## 13. Prototype scope
Feed, detalhe, monitores, wizard criação/edição. Dados estáticos ilustrativos, navegação client-side, estado local, light/dark. Sem auth real, scraping, push subscription ou mutações servidor.
