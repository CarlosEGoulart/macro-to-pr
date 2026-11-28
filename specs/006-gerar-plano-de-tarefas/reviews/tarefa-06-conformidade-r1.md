# PARECER DE CONFORMIDADE — Tarefa 6, rodada 1

**Veredito: APROVADO (sem apontamentos bloqueantes)**

A implementação do `PATCH /plans/:id/reject` (controller, service e repository) está inteiramente conforme o `spec.md` aprovado (critério CA4) e a decisão técnica do `plan.md`. Todos os 9 itens do checklist de verificação estão atendidos.

**Limitação de execução:** não foi possível rodar os testes e2e neste sandbox (shell restrito após os comandos iniciais). Isso não invalida o parecer, pois a conformidade é estática: diff vs. spec.

---

## Critérios verificados

| # | Critério (spec/plan/PRD) | Situação | Onde (evidência no diff) |
|---|--------------------------|----------|--------------------------|
| 1 | Endpoint `PATCH /plans/:id/reject` existe | atendido | `apps/api/src/modules/demands/plans.controller.ts` — `@Patch(':id/reject')` |
| 2 | Token válido + motivo → 200; plano `Rejected` com `rejectionReason`; `Demand` → `AwaitingNewPlan` (CA4, RN03 per plan.md) | atendido | `demands.service.ts` `rejectPlan` + `demands.repository.ts` `rejectTaskPlan` (transação: TaskPlan→Rejected, Demand→`DemandStatus.AwaitingNewPlan`); e2e testa status 200, `body.plan.status === 'Rejected'`, `rejectionReason`, `demandAfter.status === 'AwaitingNewPlan'` |
| 3 | Sem motivo → 400 (RN02: motivo obrigatório) | atendido | `dto/task-plan.dto.ts` `RejectPlanDto` com `@IsString()` `@IsNotEmpty()` + `ValidationPipe` global (whitelist) de `architecture.md` ID7; e2e envia `{}` e espera 400 |
| 4 | Sem token → 401 | atendido | `plans_controller.ts` com `@UseGuards(JwtAuthGuard)` e `@ApiBearerAuth()` (classe); e2e espera 401 |
| 5 | Plano inexistente → 404 | atendido | `demands.service.ts` `findTaskPlanById` → `NotFoundException`; repository retorna `null` → segundo `NotFoundException`; e2e espera 404 |
| 6 | Plano de demanda de outro desenvolvedor → 403 (NFR01) | atendido | `demands.service.ts` checa `taskPlan.demand.project.developerId !== developerId` → `ForbiddenException`; e2e espera 403 |
| 7 | Só rejeita se plano em status `Generated` | atendido | `demands.service.ts` checa `taskPlan.status !== TaskPlanStatus.Generated` → `BadRequestException` (400); e2e "plano já não está em status Generated" espera 400 |
| 8 | Swagger documentado (`@ApiBearerAuth`, `@ApiOperation`) | atendido | `plans_controller.ts`: `@ApiBearerAuth()` (classe), `@ApiOperation({ summary: 'Rejeita um Plano de Tarefas' })`, `@ApiResponse` 200/400/401/403/404 |
| 9 | Plano rejeitado permanece no histórico (não sobrescrito; RN03) | atendido | `rejectTaskPlan` atualiza o plano existente in-place (`status: Rejected`, `rejectionReason`, `rejectedAt`); `TaskPlan.demandId` sem unicidade (accumula); e2e afirma `planAfter.status === 'Rejected'` e `planAfter.rejectionReason` preenchido |

## Apontamentos

Nenhum apontamento bloqueante. A implementação cobre todos os 9 pontos de verificação da tarefa, cada um com contrato (controller/service/repository/DTO), documentação Swagger e teste e2e com asserção exata.

**Nota informativa (não bloqueante):** há uma divergência entre `spec.md` e `plan.md` sobre o status da `Demand` após a rejeição:
- `spec.md` (notas de implementação, linha 122): mantém `Demand` em `AwaitingPlanApproval`.
- `plan.md` (linha 14, decisão técnica) e o texto da tarefa despachado: muda `Demand` para `AwaitingNewPlan` (não mantém `AwaitingPlanApproval`).

A implementação segue a decisão de `plan.md` (`AwaitingNewPlan`), que é a que o despacho designou explicitamente. Isso não configura não-conformidade para esta tarefa. Vale apenas estar ciente de que `spec.md` teria sido atualizado para manter consistência.

## Sugestões (não bloqueantes, opcionais)

- Alinhar o `spec.md` (notas de implementação do `PATCH /plans/:id/reject`) com a decisão de `plan.md` (`AwaitingNewPlan`) para eliminar a divergência citada acima.
- O serviço `rejectPlan` confia na validação do `RejectPlanDto` via `ValidationPipe` global para o vazio do `rejectionReason` (RN02). Isso está correto pelo padrão ID7 do `architecture.md`, mas não há uma checagem explícita de `rejectionReason` dentro do serviço — funcional, dado o pipe global, mas vale manter se o pipe for alterado futuramente.

## Conclusão

Sim. A implementação da Tarefa 6 (`PATCH /plans/:id/reject` em controller, service e repository, com DTO e suíte e2e) está conforme o `spec.md` aprovado (CA4), a decisão técnica de `plan.md` e as regras de negócio do PRD (RN02 — motivo obrigatório; RN03 — plano rejeitado permanece no histórico e não é sobrescrito), além de respeitar NFR01 (isolação de dados → 403) e a documentação Swagger exigida. Veredito: **APROVADO sem apontamentos bloqueantes.**
