# Plano — Issue #12

## Decisões técnicas

- O endpoint `POST /demandas/:id/gerar-pr` será adicionado ao `DemandsController`, protegido por `JwtAuthGuard` e `@CurrentUser`, seguindo o mesmo padrão dos endpoints existentes (`generatePlan` em `POST :id/plans`).
- O serviço `DemandsService` conterá o método `gerarPullRequestFinal(demandId, developerId)` que: valida isolamento (dono da demanda), verifica que todas as Tarefas do Plano aprovado possuem Resultado de execução aprovado, agrega o diff da última tentativa aprovada de cada Tarefa em ordem do Plano, e cria o Pull Request no Repositório associado usando o token da Conta GitHub do Desenvolvedor (vinculada em US01 / Issue #3).
- O repositório `DemandsRepository` conterá métodos para persistir a referência do Pull Request (número/URL) e o estado de falha na Demanda.
- Não há novo modelo de banco de dados; a geração de PR persiste a referência do PR e um estado de falha (quando aplicável) na entidade Demanda existente.
- A autenticação para criar o PR no GitHub externo usa o token da Conta GitHub do Desenvolvedor (mesmo do US01).

## Tarefas

<!-- 📏 O tamanho certo: cada tarefa é UM critério de aceite inteiro, ponta a ponta,
     ou um passo técnico que sozinho não prova nada mas destrava o próximo.
     Se ao descrever você usa "e" duas vezes, são duas tarefas.
     Mais de 10 tarefas: a história é grande demais, divida em duas Issues.
     Toda tarefa começa pelo teste (RED), então toda tarefa cita o critério que prova. -->

- [x] **Tarefa 1 — Endpoint POST /demandas/:id/gerar-pr inicia a geração do PR final (CA1)**
  - Cobre: CA1 (todas as tarefas do plano aprovado com resultado aprovado → PR criado no repositório com o conjunto das alterações aprovadas).
  - Teste primeiro: teste de integração que chama `POST /demandas/:id/gerar-pr` com token válido, demanda cujas tarefas do plano aprovado possuem todos resultados aprovados, espera 201 com Pull Request criado contendo o diff agregado das últimas tentativas aprovadas. Falha antes da rota existir.
  - Arquivos previstos: `apps/api/src/modules/demands/demands.controller.ts`, `demands.service.ts`, `demands.repository.ts`, DTOs (`GerarPrDto`, `GerarPrResponseDto`).

- [x] **Tarefa 2 — Validação: tarefa sem resultado aprovado impede a geração e lista as impedidoras (CA2)**
  - Cobre: CA2 (pelo menos uma tarefa sem `ExecutionResult` aprovado → geração impedida e desenvolvedor informado quais tarefas impedem a conclusão).
  - Teste primeiro: teste de integração que chama `POST /demandas/:id/gerar-pr` com pelo menos uma tarefa sem resultado aprovado, espera 400 com a lista das tarefas impedidoras. Falha antes da regra existir.
  - Arquivos previstos: `apps/api/src/modules/demands/demands.service.ts` (verificação de resultados aprovados por tarefa).

- [x] **Tarefa 3 — Referência do PR persistida na demanda e acessível na consulta (CA3)**
  - Cobre: CA3 (PR criado com sucesso → ao consultar a Demanda, a referência do PR correspondente está acessível).
  - Teste primeiro: teste que verifica que, após criar o PR com sucesso, ao consultar a Demanda (`GET /demandas/:id`), a referência do PR (número/URL) está presente. Falha antes do campo de referência existir.
  - Arquivos previstos: `apps/api/src/modules/demands/demands.service.ts`, `demands.repository.ts`, DTO de resposta da Demanda.

- [x] **Tarefa 4 — PR já existe: não cria segundo PR, redireciona ao existente (CA4)**
  - Cobre: CA4 (já existe um PR final para a Demanda → segundo PR não é criado e o desenvolvedor é direcionado ao PR já existente).
  - Teste primeiro: teste que chama o endpoint duas vezes em uma Demanda com PR existente, verifica que apenas um PR é criado e a segunda resposta aponta para o PR existente (redirecionamento automático). Falha antes da regra de idempotência existir.
  - Arquivos previstos: `apps/api/src/modules/demands/demands.service.ts`, `demands.repository.ts`.

- [ ] **Tarefa 5 — Falha do repositório: estado de falha persistido e retry após impedimento resolvido (CA5)**
  - Cobre: CA5 (tarefas aprovadas mas PR não pode ser criado por indisponibilidade/falta de acesso → nenhum trabalho aprovado perdido; estado de falha persistido na Demanda; retry possível após o impedimento ser resolvido).
  - Teste primeiro: teste que simula falha na criação do PR (repositório indisponível/sem acesso), verifica que nenhum trabalho aprovado é perdido, que o estado de falha fica registrado na Demanda e que é possível retry após o impedimento ser resolvido. Falha antes do tratamento de erro existir.
  - Arquivos previstos: `apps/api/src/modules/demands/demands.service.ts`, `demands.repository.ts` (campo de estado de falha), DTOs.

- [ ] **Tarefa 6 — Isolamento: desenvolvedor não gera PR de demanda de outro desenvolvedor (CA6)**
  - Cobre: CA6 (tentar gerar PR de demanda pertencente a outro desenvolvedor → impedido, informado de que não tem permissão).
  - Teste primeiro: teste de integração que chama `POST /demandas/:id/gerar-pr` com token de outro desenvolvedor, espera 403/404. Falha antes da verificação de dono existir.
  - Arquivos previstos: `apps/api/src/modules/demands/demands.service.ts` (verificação de dono da demanda).

- [ ] **Tarefa 7 — Frontend: Correções gerais + telas faltantes + Geração de PR final da demanda (CA1–CA6)**
  - Motivo da revisão: a tela de PR final (US10) depende de todo o ciclo anterior estar funcionando no front-end (sidebar, exibição da demanda criada, detalhe da demanda, revisão de resultados, créditos & faturamento). O escopo foi ampliado para cobrir todas as incoerências do front-end sem deixar nenhuma para trás.
  - Referências visuais (Figma, fileKey `edq6lzgx0DPXApm2WZLpxT`): nó `163-2683` (Detalhe da Demanda, frame `2:8107`), nó `163-2686` (Revisão de Resultado, frame `2:7874`), nó `163-2689` (Créditos & Faturamento, frame `2:7599`). Prints no vault `Figma-Referencias/` e notas `03-Detalhe-da-Demanda.md`, `04-Revisao-de-Resultado.md`, `05-Creditos-e-Faturamento.md`, `Sidebar.md`, `Task-7-Revisada.md`.
  - O sistema deve seguir exatamente o design do Figma: layout, posição dos elementos, tamanhos, cores, funções e fluxo.
  - Correções a aplicar (sem deixar nenhuma para trás):
    1. **Sidebar não funcionando** (`Sidebar.tsx`): adicionar `to`/`matchPath` a todos os itens (Detalhe da Demanda, Revisão de Resultados, Créditos & Faturamento, Contas de Desenvolvedores) para que naveguem; destaque de rota ativa.
    2. **Front-end não apresenta a demanda criada** (`ProjectsSelect.tsx`): após criar demanda via `+ Nova Demanda`, ela deve aparecer na listagem do projeto selecionado.
    3. **Detalhe da Demanda** (`DemandDetail.tsx` + `App.tsx`): completar carregamento de tarefas, planos e referência do PR; ativar aba Pull Request; conectar rota `/demands/:id` à sidebar.
    4. **Revisão de Resultado** (faltante): criar rota + tela `RevisaoResultado.tsx` seguindo Figma nó `163-2686` (back link, header com badge/meta chips, separação de papéis, grid resultado+revisão com diff, decisão aprovar/rejeitar, histórico da tarefa).
    5. **Créditos & Faturamento** (faltante): criar rota + tela `CreditosFaturamento.tsx` seguindo Figma nó `163-2689` (saldo disponível, pedido atual com status sem amarelo/amber, botão continuar para pagamento, tabela histórico de movimentações DATA/DESCRIÇÃO/CRÉDITOS/SALDO/STATUS).
    6. **Geração de PR final** (CA1–CA6): tela/ação para gerar PR final da demanda; erro quando há tarefas pendentes (CA2); exibição da referência do PR (CA3); redirecionamento quando já existe (CA4); estado de falha + retry (CA5); erro de permissão (CA6).
  - Acessibilidade: contraste, teclado, leitor de tela, labels claros (design tokens modo claro).
  - Teste primeiro: teste de componente/integração do front-end que chama o endpoint `POST /demandas/:id/gerar-pr` e valida a resposta e o estado da interface; testes para cada nova tela/correção.
  - Arquivos previstos:
    - `apps/web/src/features/layout/Sidebar.tsx` (correção to/matchPath)
    - `apps/web/src/features/projects/ProjectsSelect.tsx` (atualizar lista de demandas após criação)
    - `apps/web/src/features/demands/DemandDetail.tsx` (completar tarefas/planos/PR; ativar aba Pull Request)
    - `apps/web/src/features/demands/RevisaoResultado.tsx` (NOVO)
    - `apps/web/src/features/credits/CreditosFaturamento.tsx` (NOVO)
    - `apps/web/src/features/demands/GerarPrFinal.tsx` (NOVO, ou integrado ao DemandDetail)
    - `apps/web/src/features/auth/apiService.ts` (métodos faltantes: getDemands, gerarPullRequestFinal, etc.)
    - `App.tsx` (novas rotas)
    - Testes: `*.test.tsx` para cada nova tela/correção.

## Critérios sem tarefa

<!-- Precisa ficar vazio. Se sobrou critério aqui, falta tarefa. -->

-
