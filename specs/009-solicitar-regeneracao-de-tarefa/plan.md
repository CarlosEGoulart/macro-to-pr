# Plano — Issue #9

## Decisões técnicas

- O endpoint `POST /tarefas/:id/regenerar` será adicionado ao `ExecutionsController`, protegido por `JwtAuthGuard` e `@CurrentUser`, seguindo o mesmo padrão dos endpoints existentes (`executar`, `finalizar-sucesso`, `finalizar-falha`).
- O serviço `ExecutionsService` conterá o método `regenerarTarefa(taskId, developerId)` que valida isolamento, existência de `ExecutionResult` rejeitado, saldo suficiente, e delega ao `ExecutionsRepository`.
- O repositório `ExecutionsRepository` conterá o método `finalizarAttemptComoSucessoComResultado` (já existente da Tarefa 7) reutilizado para criar a nova tentativa, ou um novo método `criarNovaExecucaoParaRegeneracao` se necessário.
- Não há novo modelo de banco de dados; a regeneração cria uma nova `ExecutionAttempt` (status `Executing`, `creditConsumed=1`, `creditRefunded=0`) vinculada à mesma `Task`.

## Tarefas

<!-- 📏 O tamanho certo: cada tarefa é UM critério de aceite inteiro, ponta a ponta,
     ou um passo técnico que sozinho não prova nada mas destrava o próximo.
     Se ao descrever você usa "e" duas vezes, são duas tarefas.
     Mais de 10 tarefas: a história é grande demais, divida em duas Issues.
     Toda tarefa começa pelo teste (RED), então toda tarefa cita o critério que prova. -->

- [x] **Tarefa 1 — Endpoint POST /tarefas/:id/regenerar inicia a regeneração (CA1)**
  - Cobre: CA1 (tarefa com resultado rejeitado, saldo suficiente → nova Tentativa iniciada).
  - Teste primeiro: teste de integração que chama `POST /tarefas/:id/regenerar` com token válido, tarefa com `ExecutionResult` rejeitado e saldo suficiente, espera 201 com nova `ExecutionAttempt` criada. Falha antes da rota existir.
  - Arquivos previstos: `apps/api/src/modules/executions/executions.controller.ts`, `executions.service.ts`, `executions.repository.ts`, DTOs.

- [x] **Tarefa 2 — Validação: tarefa sem resultado rejeitado impede regeneração (CA3)**
  - Cobre: CA3 (tarefa sem `ExecutionResult` rejeitado → execução impedida com motivo informado).
  - Teste primeiro: teste de integração que chama `POST /tarefas/:id/regenerar` com tarefa sem `ExecutionResult` rejeitado, espera 400/403 com motivo. Falha antes da regra existir.
  - Arquivos previstos: `apps/api/src/modules/executions/executions.service.ts` (verificação de `ExecutionResult` rejeitado).

- [x] **Tarefa 3 — Validação: saldo insuficiente impede regeneração (CA4)**
  - Cobre: CA4 (saldo insuficiente → execução impedida e mensagem de saldo insuficiente).
  - Teste primeiro: teste de integração com saldo < 1 crédito, espera 403/400 com mensagem de saldo insuficiente. Falha antes da regra existir.
  - Arquivos previstos: `apps/api/src/modules/executions/executions.service.ts` (verificação de `CreditBalance`).

- [x] **Tarefa 4 — Isolamento: desenvolvedor não regenera tarefa de outro desenvolvedor (CA5)**
  - Cobre: CA5 (isolamento por desenvolvedor).
  - Teste primeiro: teste de integração que chama `POST /tarefas/:id/regenerar` com token de outro desenvolvedor, espera 403/404. Falha antes da regra existir.
  - Arquivos previstos: `apps/api/src/modules/executions/executions.service.ts` (verificação de dono da tarefa).

- [x] **Tarefa 5 — Histórico de tentativas mantido na regeneração (CA2)**
  - Cobre: CA2 (nova Tentativa criada por Regeneração não apaga as anteriores; Tentativas, Resultados, Revisões e decisões permanecem registrados).
  - Teste primeiro: teste que verifica que após a regeneração, as `ExecutionAttempt` anteriores, seus `ExecutionResult`, `Review` e decisões permanecem registrados e consultáveis.
  - Arquivos previstos: `apps/api/src/modules/executions/executions.service.ts`, `apps/api/src/modules/executions/executions.repository.ts`.

- [ ] **Tarefa 6 — Frontend: tela de regeneração de tarefa (CA1-CA5) — design acessível do Figma**
  - Cobre: interface do usuário para solicitar regeneração de uma Tarefa com Resultado rejeitado, incluindo seleção de Tarefa, exibição de erro quando não há Resultado rejeitado, e exibição de erro quando saldo insuficiente. O design deve seguir o protótipo do Figma (fileKey: edq6lzgx0DPXApm2WZLpxT, node: 80:467) com foco em acessibilidade (contraste, teclado, leitor de tela, labels claros).
  - Teste primeiro: teste de componente/integração do front-end que chama o endpoint `POST /tarefas/:id/regenerar` e valida a resposta e o estado da interface.
  - Arquivos previstos: `apps/web/src/features/executions/`, `apps/api/src/modules/executions/executions.controller.ts` (se necessário).

## Critérios sem tarefa

<!-- Precisa ficar vazio. Se sobrou critério aqui, falta tarefa. -->

-
