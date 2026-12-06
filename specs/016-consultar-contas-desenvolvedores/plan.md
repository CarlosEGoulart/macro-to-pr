# Plano — Issue #16

## Decisões técnicas

- Os endpoints GET /developers (listagem) e GET /developers/:id (detalhe) serão adicionados ao DevelopersController, protegidos por JwtAuthGuard e RolesGuard com @Roles('Admin'), seguindo o mesmo padrão dos endpoints existentes.
- A listagem suporta paginação (query params `page` e `limit`) e busca opcional por email ou nome (query param `q`).
- O detalhe (GET /developers/:id) retorna apenas campos básicos de identificação (id, email, nome, role, createdAt); NÃO retorna access token, githubAccountId, repositórios, demandas nem qualquer credencial externa (CA3).
- Não há novo modelo de banco de dados; a entidade Developer já existe no Prisma.
- O front-end terá uma tela de listagem (GET /developers) e uma tela de detalhe (GET /developers/:id), ambas protegidas por rota Admin, com roteamento via React Router v6.
- **Referência visual (Figma):** nó `163-2692` (frame `2:7491` "Contas de Desenvolvedores", 1280×1024). Print no vault `Figma-Referencias/06-Contas-de-Desenvolvedores.png` e nota `06-Contas-de-Desenvolvedores.md`.
- **O sistema deve seguir exatamente o design do Figma:** layout, posição dos elementos, tamanhos, cores, funções e fluxo.
  - Topbar: "Header - TOPBAR ADMIN MASTER" (64px)
  - Sidebar: "Sidebar / Admin" (240px)
  - Main: "Main - MAIN: CONTAS DE DESENVOLVEDORES" (1040×960)
  - Cabeçalho: Heading 1 "Contas de Desenvolvedores" (29px) + subtítulo "Consulte informações básicas das Contas de Desenvolvedores para fins de suporte." (19px)
  - Aviso read-only: "Esta área é somente para consulta." + "O Administrador não pode alterar dados ou operar recursos em nome do Desenvolvedor."
  - Área de busca: input "Buscar por nome ou Conta GitHub" (384×43, ícone lupa)
  - Tabela read-only: colunas DESENVOLVEDOR | CONTA GITHUB, linhas com avatar (32×32, iniciais), nome e @github-login

## Tarefas

<!-- 📏 O tamanho certo: cada tarefa é UM critério de aceite inteiro, ponta a ponta,
     ou um passo técnico que sozinho não prova nada mas destrava o próximo.
     Se ao descrever você usa "e" duas vezes, são duas tarefas.
     Mais de 10 tarefas: a história é grande demais, divida em duas Issues.
     Toda tarefa começa pelo teste (RED), então toda tarefa cita o critério que prova. -->

- [ ] **Tarefa 1 — Backend: endpoint GET /developers (listagem com paginação e busca) (CA1, CA4)**
  - Cobre: CA1 (Admin consulta listagem com paginação e busca por email/nome, visualiza campos básicos) e CA4 (lista vazia retorna array vazio sem erro).
  - Teste primeiro: teste e2e que chama GET /developers com token de Admin, espera 200 com array de desenvolvedores (ou array vazio quando não há nenhum), com campos id, email, nome, role, createdAt. Falha antes da rota existir.
  - Arquivos previstos: apps/api/src/modules/developers/developers.controller.ts, developers.service.ts, developers.repository.ts, DTOs (DeveloperListDto, DeveloperDto).

- [ ] **Tarefa 2 — Backend: endpoint GET /developers/:id (detalhe sem campos sensíveis) (CA3)**
  - Cobre: CA3 (Admin consulta conta específica e recebe apenas campos básicos; NÃO recebe access token, githubAccountId, repositórios, demandas).
  - Teste primeiro: teste e2e que chama GET /developers/:id com token de Admin, espera 200 com campos básicos e sem campos sensíveis. Falha antes da rota existir.
  - Arquivos previstos: apps/api/src/modules/developers/developers.controller.ts, developers.service.ts, developers.repository.ts.

- [ ] **Tarefa 3 — Backend: proteção de rota com RolesGuard @Roles('Admin') (CA2)**
  - Cobre: CA2 (Desenvolvedor não-Admin chama GET /developers ou GET /developers/:id, recebe 403 Forbidden).
  - Teste primeiro: teste e2e que chama GET /developers com token de Desenvolvedor (não-Admin), espera 403. Falha antes da proteção deRoles existir.
  - Arquivos previstos: apps/api/src/modules/developers/developers.controller.ts (decorador @Roles).

- [ ] **Tarefa 4 — Frontend: tela de listagem de Desenvolvedores seguindo Figma nó 163-2692 (CA1, CA4)**
  - Cobre: CA1 (tela exibe lista com paginação e busca por email/nome, campos básicos) e CA4 (lista vazia exibe array vazio sem erro).
  - **Design (Figma nó 163-2692):** seguir exatamente o layout da tela "Contas de Desenvolvedores": topbar Admin, sidebar Admin, cabeçalho com título "Contas de Desenvolvedores" + subtítulo, aviso informativo read-only "Esta área é somente para consulta", área de busca com input "Buscar por nome ou Conta GitHub" (ícone lupa), tabela read-only com colunas DESENVOLVEDOR | CONTA GITHUB e linhas com avatar (32×32, iniciais) + nome + @github-login.
  - Teste primeiro: teste de componente que renderiza a listagem seguindo o design do Figma, valida exibição de campos, busca e paginação. Falha antes da tela existir.
  - Arquivos previstos: `apps/web/src/features/developers/DevelopersList.tsx`, rotas no App.tsx.

- [ ] **Tarefa 5 — Frontend: tela de detalhe do Desenvolvedor sem campos sensíveis (CA3)**
  - Cobre: CA3 (tela de detalhe exibe id, email, nome, role, createdAt; NÃO exibe access token, githubAccountId, repositórios, demandas).
  - Teste primeiro: teste de componente que renderiza o detalhe, valida que campos sensíveis não aparecem. Falha antes da tela existir.
  - Arquivos previstos: apps/web/src/features/developers/DeveloperDetail.tsx, rota no App.tsx.

- [ ] **Tarefa 6 — Frontend: proteção de rota /developers apenas para Admin (CA2)**
  - Cobre: CA2 (Desenvolvedor tenta acessar a tela de listagem/detalhe, recebe 403 ou é impedido).
  - Teste primeiro: teste de componente/integração que valida o bloqueio para não-Admin. Falha antes da proteção existir.
  - Arquivos previstos: apps/web/src/App.tsx (rota protegida), componentes de listagem/detalhe.

- [ ] **Tarefa 7 — Testes e2e: todos os CA (CA1–CA6) passando sem regressão**
  - Cobre: todos os critérios CA1–CA4 integrados.
  - Teste primeiro: suíte e2e completa valida listagem, detalhe, busca, paginação, lista vazia, 403 para não-Admin, ausência de campos sensíveis.
  - Arquivos previstos: apps/api/test/developers.e2e-spec.ts, apps/web/src/features/developers/*.test.tsx.

## Critérios sem tarefa

<!-- Precisa ficar vazio. Se sobrou critério aqui, falta tarefa. -->

-
