# Plano — Issue #10

## Decisões técnicas

- O endpoint `PATCH /tarefas/:id/resultados/aprovar` será adicionado ao `ExecutionsController`, protegido por `JwtAuthGuard` e `@CurrentUser`, seguindo o mesmo padrão dos endpoints existentes (`executar`, `finalizar-sucesso`, `finalizar-falha`, `regenerar`).
- O serviço `ExecutionsService` conterá o método `aprovarResultado(taskId, developerId)` que valida isolamento (dono da tarefa via `Project.developerId`), existência de `ExecutionResult` com `Review` concluída (`status: Completed`), e atualiza `ExecutionResult.decision = 'Approved'` e `Task.status = 'Approved'`, delegando ao `ExecutionsRepository`.
- O endpoint `PATCH /tarefas/:id/resultados/rejeitar` será adicionado ao `ExecutionsController`, protegido por `JwtAuthGuard` e `@CurrentUser`.
- O serviço `ExecutionsService` conterá o método `rejeitarResultado(taskId, developerId, motivo)` que valida isolamento, existência de `ExecutionResult` com `Review` concluída, e atualiza `ExecutionResult.decision = 'Rejected'`, `ExecutionResult.decisionReason = motivo`, `ExecutionResult.decidedAt = agora`, e `Task.status = 'Rejected'`, delegando ao `ExecutionsRepository`. Motivo é obrigatório (RN05).
- Não há novo modelo de banco de dados; a aprovação/rejeição usa `ExecutionResult` e `Task` existentes.

## Tarefas

<!-- 📏 O tamanho certo: cada tarefa é UM critério de aceite inteiro, ponta a ponta,
     ou um passo técnico que sozinho não prova nada mas destrava o próximo.
     Se ao descrever você usa "e" duas vezes, são duas tarefas.
     Mais de 10 tarefas: a história é grande demais, divida em duas Issues.
     Toda tarefa começa pelo teste (RED), então toda tarefa cita o critério que prova. -->

- [x] **Tarefa 1 — Endpoint PATCH /tarefas/:id/resultados/aprovar aprova o resultado (CA1)**
  - Cobre: CA1 (resultado com Revisão concluída → aprovar aceita e Task vira Approved).
  - Teste primeiro: teste de integração que chama `PATCH /tarefas/:id/resultados/aprovar` com token válido, task com `ExecutionResult` e `Review` concluída, espera 200 com `Task.status = 'Approved'`. Falha antes da rota existir.
  - Arquivos previstos: `apps/api/src/modules/executions/executions.controller.ts`, `executions.service.ts`, `executions.repository.ts`, DTOs.

- [x] **Tarefa 2 — Liberar tarefas dependentes ao aprovar (CA2)**
  - Cobre: CA2 (task aprovada que era dependência → dependentes sem outras pendentes viram Eligible).
  - Teste primeiro: teste que verifica que após aprovar, as tarefas dependentes que não possuem outras dependências pendentes viram `Eligible`. Falha antes da regra existir.
  - Arquivos previstos: `apps/api/src/modules/executions/executions.service.ts`, `apps/api/src/modules/executions/executions.repository.ts`.

- [ ] **Tarefa 3 — Endpoint PATCH /tarefas/:id/resultados/rejeitar rejeita o resultado (CA3)**
  - Cobre: CA3 (rejeitar com motivo → Task vira Rejected terminal).
  - Teste primeiro: teste de integração que chama `PATCH /tarefas/:id/resultados/rejeitar` com motivo, espera 200 com `Task.status = 'Rejected'` e `ExecutionResult.decision = 'Rejected'`. Falha antes da regra existir.
  - Arquivos previstos: `apps/api/src/modules/executions/executions.controller.ts`, `executions.service.ts`.

- [ ] **Tarefa 4 — Isolamento: não aprovar/rejeitar resultado de outro desenvolvedor (CA4)**
  - Cobre: CA4 (resultado pertencente a outro desenvolvedor → impedido, sem permissão).
  - Teste primeiro: teste de integração que chama `PATCH /tarefas/:id/resultados/aprovar` com token de outro desenvolvedor, espera 403. Falha antes da regra existir.
  - Arquivos previstos: `apps/api/src/modules/executions/executions.service.ts` (verificação de dono da tarefa).

## Critérios sem tarefa

<!-- Precisa ficar vazio. Se sobrou critério aqui, falta tarefa. -->

-
