# PARECER DE CONFORMIDADE — Tarefa 1, rodada 1

**Veredito: APROVADO** (com um apontamento não bloqueante)

## Apontamentos

### Apontamento 1 — Campos opcionais `approvedAt?` e `rejectedAt?` ausentes em `TaskPlan`

Evidência — spec.md, "Notas de implementação" (linhas 113-114):
> `TaskPlan`: `id` (uuid), `demandId` (FK → Demand, sem unicidade...), `status` (Generated, Approved, Rejected), `rejectionReason?`, `createdAt`, `approvedAt?`, `rejectedAt?`.

Evidência — `apps/api/prisma/schema.prisma` (diff do working tree):
```
model TaskPlan {
  id             String         @id @default(uuid()) @db.Uuid
  demandId       String         @db.Uuid
  status         TaskPlanStatus @default(Generated)
  rejectionReason String?
  createdAt      DateTime       @default(now())
  updatedAt      DateTime       @updatedAt
  demand Demand @relation(fields: [demandId], references: [id])
  tasks  Task[]
}
```

O schema implementado não declara `approvedAt?` nem `rejectedAt?`, que constam do spec de implementação para `TaskPlan`. Esses campos são opcionais e são consumidos pelo fluxo de aprovação/rejeição de plano (Tarefas 5 e 6 do `plan.md`), **não** são necessários para satisfazer CA1 nem CA2 desta tarefa. Como a Tarefa 1 se restringe a schema+migration para CA1/CA2, o desvio não bloqueia a tarefa, mas deverá ser complementado quando as Tarefas 5/6 forem implementadas.

---

## Verificação item a item (o que foi solicitado)

| # | Verificação | Status | Evidência |
|---|-------------|--------|-----------|
| 1 | Entidades `TaskPlan`, `Task`, `TaskDependency` existem no `schema.prisma` com os campos corretos | ✅ Conforme | `TaskPlan` (id, demandId, status, rejectionReason, createdAt, updatedAt); `Task` (id, title, description, demandId, planId, status, order, createdAt, updatedAt); `TaskDependency` (taskId, dependsOnTaskId). |
| 2 | FKs corretas | ✅ Conforme | `TaskPlan.demandId → Demand.id`; `Task.demandId → Demand.id`; `Task.planId → TaskPlan.id`; `TaskDependency.taskId → Task.id`; `TaskDependency.dependsOnTaskId → Task.id`. Confirmadas tanto no schema (`@relation(fields:..., references:...)`) quanto no migration (5 `ALTER TABLE ... ADD CONSTRAINT ... FOREIGN KEY ... REFERENCES ...`). |
| 3 | PK composta de `TaskDependency` declarada | ✅ Conforme | Schema: `@@id([taskId, dependsOnTaskId])`. Migration: `CONSTRAINT "TaskDependency_pkey" PRIMARY KEY ("taskId","dependsOnTaskId")`. |
| 4 | Enuns de status coerentes com o spec | ✅ Conforme | `TaskPlanStatus`: Generated, Approved, Rejected (spec: Generated, Approved, Rejected). `TaskStatus`: Pending, Eligible, Executing, AwaitingReview, AwaitingDecision, Approved, Rejected (spec: Pending, Eligible, Executing, AwaitingReview, AwaitingDecision, Approved, Rejected). Default de `Task.status` é `Pending`, coerente com CA4 ("as Tarefas ficam com status `Pending`, não `Executing`"). |
| 5 | Migration SQL corresponde ao schema | ✅ Conforme | `apps/api/prisma/migrations/20261128192342_create_task_plan/migration.sql` cria os dois enuns, as três tabelas com colunas/tipos/defaults iguais ao schema, as 5 FKs e a PK composta. |
| 6 | Cobertura de CA1 e CA2 nesta tarefa | ✅ Conforme (nível de modelo de dados) | CA1: plano associado à Demanda com uma ou mais Tarefas é suportado por `TaskPlan.demandId → Demand` + `Task.planId → TaskPlan`. CA2: dependências representadas e verificáveis por `TaskDependency` (PK composto, duas FKs para `Task`). Lembrete do spec/plano: esta tarefa só cria schema+migration; a validação funcional (e2e de `POST /demands/:id/plans`) vem na Tarefa 2/3, portanto CA1/CA2 estão cobertas no escopo desta tarefa. |

---

## Sugestões (não bloqueantes, opcionais)

1. Adicionar os campos `approvedAt?` e `rejectedAt?` ao modelo `TaskPlan` (e à respectiva migration) para ficar 100% alinhado ao spec de implementação e atender as Tarefas 5/6 (approve/reject).
2. O `plan.md` menciona na Tarefa 5/6 o status da `Demand` mudando para `AwaitingNewPlan` após rejeição; confirme que o enum de status de `Demand` já contempla esse valor (não está no escopo desta tarefa, mas impacta as FKs/contratos futuros).

---

## Conclusão

A implementação da Tarefa 1 está **conforme o spec.md aprovado para esta tarefa específica**. As três entidades, todas as FKs, a PK composta de `TaskDependency`, os enuns de status e a migration SQL estão corretos e atendem ao que CA1 e CA2 exigem no nível de modelo de dados (schema + migration). O único desvio é a ausência dos campos opcionais `approvedAt?`/`rejectedAt?` em `TaskPlan`, que não bloqueia CA1/CA2 e pertence ao fluxo de aprovação/rejeição das Tarefas 5/6.

**Veredito final: APROVADO.**
