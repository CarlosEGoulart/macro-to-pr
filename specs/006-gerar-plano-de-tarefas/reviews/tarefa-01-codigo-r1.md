# PARECER DE CÓDIGO — Tarefa 1, rodada 1

**Veredito: APROVADO** (com um apontamento não-bloqueante)

## Apontamentos

- **TaskPlan está faltando os campos `approvedAt?` e `rejectedAt?` definidos no glossário**
  - Evidência `architecture.md` (linha 138): `TaskPlan | id, demandId (FK), status (Generated, Approved, Rejected), rejectionReason?, createdAt, **approvedAt?**, **rejectedAt?**`
  - Evidência `architecture.md` (Mermaid, linhas 302-303): `datetime approvedAt`, `datetime rejectedAt`
  - Evidência do código (`apps/api/prisma/schema.prisma`, linhas 97-107): o model `TaskPlan` declara apenas `id`, `demandId`, `status`, `rejectionReason?`, `createdAt`, `updatedAt` — **não há `approvedAt` nem `rejectedAt`**. A migration SQL correspondente (`apps/api/prisma/migrations/20261128192342_create_task_plan/migration.sql`, linhas 14-23) também não cria essas colunas.
  - Prejuízo concreto: quando as tarefas de aprovação/rejeição de plano (US05) forem implementadas, não haverá coluna para registrar o instante da decisão, forçando uma alteração de schema posterior. É um gap de completude contra o glossário, não uma violação de camada.

## Sugestões (não bloqueantes)

- Incluir `approvedAt?` e `rejectedAt?` (tipo `DateTime`, opcionais) no model `TaskPlan` do `schema.prisma` e gerar uma migration correspondente, para ficar integralmente conforme o glossário da linha 138.
- O `plan.md` incluso no diff já lista esses campos na descrição do `TaskPlan` (`createdAt, approvedAt?, rejectedAt?`), o que reforça que a intenção é tê-los no schema.

## Itens verificados e conformes (sem apontamentos)

| # | Verificação | Status | Evidência |
|---|-------------|--------|-----------|
| 1 | Entidades `TaskPlan`, `Task`, `TaskDependency` no `schema.prisma` | ✅ | `schema.prisma` linhas 97-134 |
| 2 | Enum `TaskPlanStatus`: Generated, Approved, Rejected | ✅ | `schema.prisma` linhas 70-74; migration SQL linhas 8, 17 |
| 3 | Enum `TaskStatus`: Pending, Eligible, Executing, AwaitingReview, AwaitingDecision, Approved, Rejected | ✅ | `schema.prisma` linhas 76-84; migration SQL linha 11 |
| 4 | PK composta de `TaskDependency`: `taskId` + `dependsOnTaskId` | ✅ | `schema.prisma` linha 133 (`@@id([taskId, dependsOnTaskId])`); migration SQL linhas 42-46 |
| 5 | Relacionamento 1:N `Demand → TaskPlan` | ✅ | `Demand.taskPlans TaskPlan[]` + `TaskPlan.demand @relation`; migration SQL linha 49 |
| 6 | Relacionamento 1:N `TaskPlan → Task` | ✅ | `TaskPlan.tasks Task[]` + `Task.plan @relation(fields:[planId])`; migration SQL linha 55 |
| 7 | Relacionamento 1:N `Task → TaskDependency` (ambos papéis) | ✅ | `Task.dependencies` + `Task.dependedBy` + `TaskDependency.task` / `dependsOnTask`; migration SQL linhas 58-61 |
| 8 | Nomes PT → EN (Demanda→Demand, Tarefa→Task, Plano de tarefas→TaskPlan, Dependência de tarefa→TaskDependency) | ✅ | `schema.prisma` models `Demand`, `Task`, `TaskPlan`, `TaskDependency` |
| 9 | Nenhuma violação de camada (sem controller/service/DTO fora do escopo) | ✅ | Diff toca apenas `schema.prisma`, migration, arquivos gerados pelo Prisma e `plan.md` |
| 10 | Campos `createdAt` / `updatedAt` presentes | ✅ | `TaskPlan` (linhas 102-103) e `Task` (linhas 117-118); migration SQL linhas 19-20, 34-35 |
| 11 | UUID como PK em todas as entidades | ✅ | `@id @default(uuid()) @db.Uuid` em `TaskPlan.id`, `Task.id`; migration SQL linhas 15, 27 |

## Conclusão

A implementação está **conforme o `architecture.md` para esta tarefa**: as três entidades, os enums de status, a PK composta, os relacionamentos 1:N, os nomes PT→EN, os timestamps e o UUID como PK estão todos corretos. Não há criação de controller, service ou qualquer outra camada fora do escopo da Tarefa 1.

O único gap é a ausência dos campos opcionais `approvedAt?` e `rejectedAt?` em `TaskPlan`, previstos na linha 138 do glossário. Não bloqueia a aprovação da rodada 1, mas deve ser corrigido antes que as funcionalidades de aprovação/rejeição de plano dependam desses campos.
