# Plano — Issue #8

## Decisões técnicas

### Entidades Prisma (`apps/api/prisma/schema.prisma`)
- **`ExecutionAttempt`**: `id` (uuid, PK), `taskId` (uuid, FK → `Task.id`), `status` (enum: "Executing"\|"CompletedWithResult"\|"Failed"), `startedAt` (DateTime), `finishedAt` (DateTime?), `failureReason` (String?), `creditConsumed` (Int — sempre 1), `creditRefunded` (Int — 0 ou 1).
- **`ExecutionResult`**: `id` (uuid, PK), `executionAttemptId` (uuid, UK e FK → `ExecutionAttempt.id` — no máximo um Resultado por Tentativa), `diff` (JSON), `filesChanged` (Int), `summary` (String), `createdAt` (DateTime). Campos de decisão (`decision`, `decisionReason`, `decidedAt`) pertencem à US08, não à US06.
- Relação: `Task` 1 — N `ExecutionAttempt`; `ExecutionAttempt` 1 — 1 `ExecutionResult`.

### Módulo `executions` (`apps/api/src/modules/executions/`)
- Segue padrão Controller → Service → Repository + Prisma, importando `PrismaModule`.
- Rotas protegidas por JWT (`JwtAuthGuard`).
- Isolamento: só o dono da `Task`/`Demanda` pode iniciar execução.

### Endpoints
1. **`POST /tarefas/:id/executar`** (protegido por JWT): inicia a execução de uma Tarefa.
   - Valida que o Plano está aprovado (`TaskPlan.status === 'Approved'`).
   - Valida que todas as dependências da Tarefa estão `Approved`.
   - Valida que o desenvolvedor tem saldo suficiente (≥ 1 crédito).
   - Cria `ExecutionAttempt` com status `Executing`, `startedAt = now`, `creditConsumed = 1`.
   - Debita 1 crédito do `CreditBalance` e registra `CreditMovement` (type=Debit, source=ExecutionAttempt).
   - Retorna 201 com a `ExecutionAttempt` criada (execução assíncrona: o processamento ocorre em background).

### Regras de negócio (da spec)
- Custo fixo: 1 crédito por execução.
- Débito no início da execução; reembolso (`creditRefunded = 1`) se a tentativa falhar.
- Isolamento: `developerId` vem do token JWT (`CurrentUser`), nunca da requisição.

## Tarefas

<!-- 📏 O tamanho certo: cada tarefa é UM critério de aceite inteiro, ponta a ponta,
     ou um passo técnico que sozinho não prova nada mas destrava o próximo.
     Se ao descrever você usa "e" duas vezes, são duas tarefas.
     Mais de 10 tarefas: a história é grande demais, divida em duas Issues.
     Toda tarefa começa pelo teste (RED), então toda tarefa cita o critério que prova. -->

- [x] **Tarefa 1 — Entidades ExecutionAttempt e ExecutionResult no schema + migration**
  - Cobre: suporte de dados a CA1–CA6; passo técnico, não prova sozinho; destrava a Tarefa 2 (sem schema não há execução nem resultado).
  - Teste primeiro: passo técnico (sem teste de comportamento; valida-se na Tarefa 2).
  - Arquivos previstos: `apps/api/prisma/schema.prisma`, nova migration (`prisma/migrations/`).

- [x] **Tarefa 2 — Rota POST /tarefas/:id/executar inicia a execução (CA1)**
  - Cobre: CA1 (tarefa em plano aprovado, dependências atendidas, saldo suficiente → nova Tentativa iniciada).
  - Teste primeiro: teste de integração que chama `POST /tarefas/:id/executar` com token válido, plano aprovado, dependências atendidas, saldo suficiente, espera 201 com `ExecutionAttempt` criada. Falha antes da rota existir.
  - Arquivos previstos: `apps/api/src/modules/executions/executions.controller.ts`, `executions.service.ts`, `executions.repository.ts`, DTOs.

- [x] **Tarefa 3 — Validação: plano não aprovado → execução impedida (CA2)**
  - Cobre: CA2 (plano não aprovado → execução impedida e motivo informado).
  - Teste primeiro: teste de integração que chama `POST /tarefas/:id/executar` com plano não aprovado (`Generated` ou `Rejected`), espera 403/400 com motivo. Falha antes da regra existir.
  - Arquivos previstos: `apps/api/src/modules/executions/executions.service.ts` (verificação de plano).

- [x] **Tarefa 4 — Validação: dependências pendentes → execução impedida com lista (CA3)**
  - Cobre: CA3 (dependências não atendidas → execução impedida e quais dependências impedem informadas).
  - Teste primeiro: teste de integração com tarefa que tem dependências pendentes, espera impedimento com lista de dependências que bloqueiam. Falha antes da regra existir.
  - Arquivos previstos: `apps/api/src/modules/executions/executions.service.ts` (verificação de dependências via `TaskDependency`).

- [x] **Tarefa 5 — Validação: saldo insuficiente → execução impedida (CA4)**
  - Cobre: CA4 (saldo insuficiente → execução impedida e mensagem de saldo insuficiente).
  - Teste primeiro: teste de integração com saldo < 1 crédito, espera 403/400 com mensagem de saldo insuficiente. Falha antes da regra existir.
  - Arquivos previstos: `apps/api/src/modules/executions/executions.service.ts` (verificação de `CreditBalance`).

- [x] **Tarefa 6 — Débito de crédito ao iniciar + reembolso se falhar (CA4, CA6)**
  - Cobre: parte de CA4 (saldo suficiente necessário) e CA6 (reembolso em caso de falha).
  - Teste primeiro: teste que verifica débito de 1 crédito ao iniciar a execução e reembolso (`creditRefunded = 1`) quando a tentativa falha. Falha antes do débito/reembolso existir.
  - Arquivos previstos: `apps/api/src/modules/executions/executions.service.ts`, `apps/api/src/modules/credits/` (saldo e movimentação).

- [x] **Tarefa 7 — Tentativa com sucesso → resultado disponível para Revisão (CA5)**
  - Cobre: CA5 (tentativa finalizada com sucesso → resultado disponível para Revisão antes de qualquer Aprovação).
  - Teste primeiro: teste que verifica que quando a `ExecutionAttempt` termina com status `CompletedWithResult`, um `ExecutionResult` é criado e vinculado. Falha antes do comportamento existir.
  - Arquivos previstos: `apps/api/src/modules/executions/executions.service.ts`, `apps/api/src/modules/executions/executions.repository.ts`.

- [x] **Tarefa 8 — Tentativa com falha → falha registrada, sem resultado (CA6)**
  - Cobre: CA6 (tentativa que falha → falha registrada e nenhum resultado encaminhado para aprovação).
  - Teste primeiro: teste que verifica que quando a `ExecutionAttempt` termina com status `Failed`, a `failureReason` é registrada e nenhum `ExecutionResult` é criado. Falha antes do comportamento existir.
  - Arquivos previstos: `apps/api/src/modules/executions/executions.service.ts`.

- [x] **Tarefa 9 — Isolamento: desenvolvedor não executa tarefa de outro desenvolvedor**
  - Cobre: isolamento por desenvolvedor (aplica-se a todos os CA1–CA6; princípio da spec).
  - Teste primeiro: teste de integração que chama `POST /tarefas/:id/executar` com token de outro desenvolvedor, espera 403/404. Falha antes da regra existir.
  - Arquivos previstos: `apps/api/src/modules/executions/executions.service.ts` (verificação de dono da tarefa).

- [ ] **Tarefa 10 — Gravar pareceres de revisão da Tarefa 7 (CA5)**
  - Cobre: falta de arquivos `tarefa-07-conformidade-r1.md` e `tarefa-07-codigo-r1.md` na pasta `specs/008-iniciar-execucao-de-tarefa/reviews/`.
  - Teste primeiro: passo técnico (gravação de arquivos de parecer existentes; valida-se na auditoria final).
  - Arquivos previstos: `specs/008-iniciar-execucao-de-tarefa/reviews/tarefa-07-conformidade-r1.md`, `specs/008-iniciar-execucao-de-tarefa/reviews/tarefa-07-codigo-r1.md`.

## Critérios sem tarefa

<!-- Precisa ficar vazio. Se sobrou critério aqui, falta tarefa. -->

-
