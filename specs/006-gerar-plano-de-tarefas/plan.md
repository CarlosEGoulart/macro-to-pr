# Plano — Issue #6

## Decisões técnicas

- Novas entidades no `prisma/schema.prisma`:
  - `TaskPlan`: `id` (uuid), `demandId` (FK → Demand, **sem** unicidade: uma Demanda acumula planos rejeitados e gera novos, RN03), `status` (Generated, Approved, Rejected), `rejectionReason?`, `createdAt`, `approvedAt?`, `rejectedAt?`.
  - `Task`: `id` (uuid), `title`, `description`, `demandId` (FK → Demand), `planId` (FK → TaskPlan), `status` (Pending, Eligible, Executing, AwaitingReview, AwaitingDecision, Approved, Rejected), `order`, `createdAt`, `updatedAt`. Dependências entre Tarefas são registradas na entidade `TaskDependency`, não como atributo desta tabela.
  - `TaskDependency`: `taskId` + `dependsOnTaskId` (PK composto, ambas FK → Task) — tabela de junção N:N de dependência entre Tarefas (US04/US06).
- Migration nova para as três tabelas acima.
- Endpoints novos no módulo `demands` (backend, protegidos por `JwtAuthGuard`, todos com documentação Swagger `@ApiBearerAuth()` e `@ApiOperation`):
  - `POST /demands/:id/plans` — gera um novo `TaskPlan` (status `Generated`) com Tarefas e dependências inferidas pela IA (endpoint gratuito da NVIDIA). Muda o status da `Demand` para `AwaitingPlanApproval`. Retorna o plano **com suas Tarefas e dependências**. Regras CA1, CA2, CA3. Apenas o dono da Demanda pode gerar (403 caso contrário — NFR01).
  - `GET /demands/:id/plans` — lista os planos da Demanda (incluindo históricos rejeitados) **com suas Tarefas e dependências** para exibir o "Histórico de Planos" e a estrutura de dependências na aba Plano. CA4.
  - `PATCH /plans/:id/approve` — aprova o plano (status `Approved`), muda `Demand` para `PlanApproved` e as Tarefas para `Eligible`. (Cabe à US05, mas o endpoint é criado aqui para completar o contrato.)
  - `PATCH /plans/:id/reject` — rejeita o plano (status `Rejected` com `rejectionReason`), muda `Demand` para `AwaitingNewPlan` (não mantém `AwaitingPlanApproval`) para permitir nova geração de plano. O plano rejeitado permanece no histórico e não é sobrescrito (RN03). (Cabe à US05, mas o endpoint é criado aqui.)
- `DemandsRepository` ganha métodos `createTaskPlan`, `findTaskPlansByDemand`, `findTaskPlanById`, `approveTaskPlan`, `rejectTaskPlan`, `createTask`, `findTasksByPlan`, `createTaskDependency`.
- `TaskPlanService` (novo) — orquestra a geração: valida se a Demanda está em `Draft`, chama a IA NVIDIA para gerar tarefas+dependências, persiste `TaskPlan` + `Task` + `TaskDependency` em transação, muda `Demand` para `AwaitingPlanApproval`.
- **DTOs de resposta dos endpoints de plano:**
  - `POST /demands/:id/plans` e `GET /demands/:id/plans` retornam `{ id, demandId, status, rejectionReason?, createdAt, approvedAt?, rejectedAt?, tasks: [{ id, title, description, demandId, planId, status, order, createdAt, updatedAt, dependencies: [{ dependsOnTaskId }] }] }`.
- Frontend:
  - `apiService.ts`: adicionar `generatePlan(demandId)`, `getPlans(demandId)`, `approvePlan(planId)`, `rejectPlan(planId)`.
  - `DemandDetail.tsx`: ativar a aba "Plano" e renderizar o conteúdo conforme o protótipo Figma node `80:467` (título "Plano de Tarefas", subtítulo, card do plano, estrutura de dependências, histórico de planos, botões "Rejeitar Plano" / "Aprovar Plano"), seguindo `docs/design-tokens.md` (modo claro).

## Tarefas

- [x] **Tarefa 1 — Entidades `TaskPlan`, `Task`, `TaskDependency` no Prisma schema + migration**
  - Cobre: CA1, CA2
  - Teste primeiro: não se aplica (mudança de schema; validada pelo teste e2e de `POST /demands/:id/plans` na Tarefa 2)
  - Arquivos previstos: `apps/api/prisma/schema.prisma`, `apps/api/prisma/migrations/<timestamp>_create_task_plan/migration.sql`

- [x] **Tarefa 2 — `TaskPlanService`: integração com IA NVIDIA para gerar tarefas e dependências**
  - Cobre: CA1, CA2
  - Teste primeiro: unitário do serviço — mocka a chamada à API NVIDIA e verifica que o serviço monta a lista de tarefas com título, descrição, ordem e dependências entre si; trata erro da IA (timeout, resposta inválida, status não-200) lançando exceção de negócio informando que são necessárias informações adicionais (CA3)
  - Arquivos previstos: `apps/api/src/modules/demands/task-plan.service.ts` (novo), `apps/api/src/modules/demands/task-plan.service.spec.ts` (novo)

- [x] **Tarefa 3 — `POST /demands/:id/plans` no controller, service e repository (CA1, CA2, CA3)**
  - Cobre: CA1, CA2, CA3, NFR01 (isolação de dados)
  - Teste primeiro: e2e `POST /demands/:id/plans` com demanda válida em `Draft` do desenvolvedor autenticado → 201, retorna `TaskPlan` com uma ou mais `Task` e dependências (via `TaskPlanService`); demanda não em `Draft` → 400 (informações insuficientes); sem token → 401; demanda inexistente → 404; demanda pertencente a outro desenvolvedor → 403 (NFR01); nenhuma `ExecutionAttempt` é iniciada
  - Arquivos previstos: `apps/api/src/modules/demands/demands.controller.ts`, `apps/api/src/modules/demands/demands.service.ts`, `apps/api/src/modules/demands/demands.repository.ts`, `apps/api/src/modules/demands/demands.module.ts`, `apps/api/src/modules/demands/dto/` (novos DTOs de plano/tarefa), `apps/api/test/demands.e2e-spec.ts` (nova suíte). Endpoint documentado com Swagger (`@ApiBearerAuth`, `@ApiOperation`).

- [ ] **Tarefa 4 — `GET /demands/:id/plans` no controller, service e repository (CA4, NFR01)**
  - Cobre: CA4, NFR01 (isolação de dados)
  - Teste primeiro: e2e `GET /demands/:id/plans` com token válido → 200 com lista de planos (incluindo rejeitados); sem token → 401; demanda inexistente → 404; demanda pertencente a outro desenvolvedor → 403 (NFR01)
  - Arquivos previstos: `apps/api/src/modules/demands/demands.controller.ts`, `apps/api/src/modules/demands/demands.service.ts`, `apps/api/src/modules/demands/demands.repository.ts`, `apps/api/test/demands.e2e-spec.ts` (adicionar suíte). Endpoint documentado com Swagger (`@ApiBearerAuth`, `@ApiOperation`).

- [ ] **Tarefa 5 — `PATCH /plans/:id/approve` no controller, service e repository (contrato US05)**
  - Cobre: CA4 (aprovar plano)
  - Teste primeiro: e2e `PATCH /plans/:id/approve` com token válido → 200, plano vira `Approved`, `Demand` vira `PlanApproved`, tarefas viram `Eligible`; sem token → 401; plano inexistente → 404; plano de demanda de outro desenvolvedor → 403 (NFR01). Endpoint documentado com Swagger (`@ApiBearerAuth`, `@ApiOperation`).
  - Arquivos previstos: `apps/api/src/modules/demands/demands.controller.ts`, `apps/api/src/modules/demands/demands.service.ts`, `apps/api/src/modules/demands/demands.repository.ts`, `apps/api/test/demands.e2e-spec.ts` (adicionar suíte)

- [ ] **Tarefa 6 — `PATCH /plans/:id/reject` no controller, service e repository (contrato US05)**
  - Cobre: CA4 (rejeitar plano)
  - Teste primeiro: e2e `PATCH /plans/:id/reject` com token válido e motivo → 200, plano vira `Rejected` com `rejectionReason`, `Demand` muda para `AwaitingNewPlan` (não permanece `AwaitingPlanApproval`); sem motivo → 400 (RN02: motivo obrigatório); sem token → 401; plano inexistente → 404; plano de demanda de outro desenvolvedor → 403 (NFR01). Endpoint documentado com Swagger (`@ApiBearerAuth`, `@ApiOperation`).
  - Arquivos previstos: `apps/api/src/modules/demands/demands.controller.ts`, `apps/api/src/modules/demands/demands.service.ts`, `apps/api/src/modules/demands/demands.repository.ts`, `apps/api/test/demands.e2e-spec.ts` (adicionar suíte)

- [ ] **Tarefa 7 — `apiService.ts`: métodos `generatePlan`, `getPlans`, `approvePlan`, `rejectPlan` (frontend)**
  - Cobre: CA1, CA4
  - Teste primeiro: unitário `apiService` — cada método chama o endpoint correto com `Authorization: Bearer <token>` no header; base URL `http://localhost:3000`
  - Arquivos previstos: `apps/web/src/features/auth/apiService.ts`, `apps/web/src/features/auth/apiService.test.ts`

- [ ] **Tarefa 8 — Frontend: aba "Plano" ativada em `DemandDetail.tsx` conforme protótipo Figma node 80:467**
  - Cobre: CA1, CA2, CA4
  - Teste primeiro: teste de componente — renderiza título "Plano de Tarefas", subtítulo, card do plano com badge "Gerado", estrutura de dependências (tarefas numeradas com badge, título, linha "Depende de: Tarefa X" ou "Sem dependências pendentes"), histórico de planos, botões "Rejeitar Plano" (fundo branco, borda `#dc2626`, texto `#dc2626`) e "Aprovar Plano" (fundo `#6164F1`, texto branco). Quando a Demanda está em `AwaitingNewPlan` (após rejeição), exibe botão para gerar novo Plano; quando em `Draft`, permite gerar o primeiro Plano.
  - Arquivos previstos: `apps/web/src/features/demands/DemandDetail.tsx` (ativar aba Plano + novo componente `PlanoTab` ou seção inline), `apps/web/src/features/demands/DemandDetail.test.tsx` (adicionar testes da aba Plano)

## Critérios sem tarefa

-
