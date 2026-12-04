# Parede de Conformidade — Tarefa 3, rodada 1

**Veredito:** APROVADO

## Critérios verificados

| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA2 — Plano não aprovado impede execução e informa o motivo | atendido | spec.md:21; executions.e2e-spec.ts:420-434 |
| CA2 — Plano com status `Generated` (não aprovado) | atendido | executions.e2e-spec.ts:357-362 (`TaskPlanStatus.Generated`) |
| CA2 — Retorna 400 | atendido | executions.e2e-spec.ts:424 (`.expect(400)`) |
| CA2 — Corpo da resposta informa o motivo | atendido | executions.e2e-spec.ts:427 (`toContain('plano de tarefas não está aprovado')`) |
| CA2 — Nenhuma `ExecutionAttempt` criada | atendido | executions.e2e-spec.ts:430-433 (`count ... toBe(0)`) |
| Regra de serviço já existente (não alterada nesta tarefa) | atendido | executions.service.ts:53-58 (`task.plan.status !== TaskPlanStatus.Approved` → `BadRequestException`) |
| Termos do glossário respeitados | atendido | architecture.md:132 (`ExecutionAttempt`), :138 (`TaskPlan` status `Generated`), :131 (`TaskStatus.Pending`) |

## Apontamentos

Nenhum. O teste de integração da CA2 prova exatamente o que o critério de aceite pede: plano `Generated` → POST `/tarefas/:id/executar` → 400 com mensagem descritiva → zero `ExecutionAttempt` persistida. A mensagem do teste (`'plano de tarefas não está aprovado'`) é substring exato da exceção lançada pelo service (`executions.service.ts:56`). Não há escopo inflado.

Veredito: **APROVADO**.
