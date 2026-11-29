# PARECER DE CONFORMIDADE — Tarefa 3, rodada 1

**Veredito: APROVADO**

A implementação cobre integralmente os critérios de aceite CA1, CA2, CA3 e a NFR01 para a Tarefa 3 (`POST /demands/:id/plans`). Não há apontamentos bloqueantes.

---

### Verificação dos 9 pontos

| # | Pergunta | Status | Evidência |
|---|----------|--------|-----------|
| 1 | Endpoint `POST /demands/:id/plans` com `@Param('id')` no controller? | ✅ | `apps/api/src/modules/demands/demands.controller.ts`: `@Post(':id/plans')` + `@Param('id') id: string` |
| 2 | Controller delega ao service (sem Prisma direto)? | ✅ | Controller chama `this.demandsService.generatePlan(id, developerId)`; nenhum `this.prisma` no controller |
| 3 | Service valida existência, propriedade, Draft, título/descrição, chama `TaskPlanService.generatePlan`? | ✅ (validações divididas) | `DemandsService.generatePlan` valida existência (`NotFoundException`) e propriedade (`ForbiddenException`, NFR01) via `findDemandByIdAndDeveloper`, depois chama `taskPlanService.generatePlan(demandId)`. `TaskPlanService.generatePlan` valida `status !== 'Draft'` (`BadRequestException`, 400) e `!title || !description` (`BadRequestException`, 400) antes de chamar a IA. Todas as validações ocorrem na cadeia de chamada. |
| 4 | Retorna 201 com TaskPlan contendo tarefas e dependências (CA1, CA2)? | ✅ | `@HttpCode(HttpStatus.CREATED)` + `GeneratePlanResponseDto` → `TaskPlanResponseDto` com `tasks[]` e cada `TaskResponseDto` com `dependencies[]` (dependsOnTaskId) |
| 5 | Não em Draft → 400 (CA3)? Sem token → 401? Inexistente → 404? Outro dev → 403 (NFR01)? | ✅ | 400: `TaskPlanService` (Draft/título/descrição). 401: `JwtAuthGuard` no controller. 404: `DemandsService` quando `!demand`. 403: `DemandsService` quando `demand.project.developerId !== developerId`. Todos cobertos pelos testes e2e. |
| 6 | Nenhuma `ExecutionAttempt` iniciada (CA3)? | ✅ | `TaskPlanService` + `createTaskPlanAndTasks` criam apenas `TaskPlan`, `Task`, `TaskDependency` e atualizam `Demand.status`; nunca criam `ExecutionAttempt` |
| 7 | Swagger documentado (`@ApiBearerAuth`, `@ApiOperation`)? | ✅ | Controller tem `@ApiBearerAuth()` (nível de classe), `@ApiOperation({ summary: 'Gera o Plano de Tarefas de uma Demanda' })` e `@ApiResponse(201, type: GeneratePlanResponseDto)` |
| 8 | DTOs criados e decorados com `@ApiProperty`/`@ApiPropertyOptional`? | ✅ | Novo arquivo `apps/api/src/modules/demands/dto/task-plan.dto.ts` com `TaskDependencyResponseDto`, `TaskResponseDto`, `TaskPlanResponseDto`, `GeneratePlanResponseDto`, todos decorados |
| 9 | `TaskPlanService` registrado nos providers do Module? | ✅ | `demands.module.ts`: `providers: [DemandsService, DemandsRepository, TaskPlanService]` |

---

### CA1, CA2, CA3 — conformidade com o spec.md

- **CA1** — Plano associado à Demanda (`demandId`), com uma ou mais Tarefas, Demanda passa para `AwaitingPlanApproval` (aguarda aprovação), resposta 201 informando que o plano foi gerado. Implementado em `createTaskPlanAndTasks` (status `Generated`, demanda atualizada para `AwaitingPlanApproval`) e retornado via `findTaskPlanById`.
- **CA2** — Dependências representadas via `TaskDependency` (`taskId` + `dependsOnTaskId`) e devolvidas no DTO (`dependencies[].dependsOnTaskId`), verificáveis antes da execução. Tarefas criadas com `status: Pending` (não `Executing`).
- **CA3** — Quando não Draft ou sem título/descrição: 400 com mensagem informando que são necessárias informações adicionais; nenhuma `ExecutionAttempt` iniciada. Quando a IA falha: também 400 sem iniciar execução.

---

### Observações (não bloqueantes)

1. **Local das validações de CA3.** O item 3 do checklist pressupõe que "está em Draft" e "tem título/descrição" fossem validadas no `DemandsService` *antes* de chamar `TaskPlanService.generatePlan`. Na implementação, essas duas validações residem no `TaskPlanService` (linhas 46–57 de `task-plan.service.ts`), junto com a chamada à IA. Isso está alinhado ao spec, que designa o `TaskPlanService` como local da lógica de geração (incluindo a IA NVIDIA). Funcionalmente, CA3 está totalmente coberto; apenas a responsabilidade está dividida entre os dois services. Não é bloqueante.

2. **Teste e2e de CA3.** O teste "não inicia ExecutionAttempt quando a geração falha por informações insuficientes" na verdade simula uma falha da IA (`fetch` rejeitado com timeout), não uma demanda sem título/descrição. Ele não asserta explicitamente a ausência de `ExecutionAttempt`. Como o código nunca cria `ExecutionAttempt`, CA3 está coberto na implementação, mas o teste poderia ser mais preciso para espelhar o texto do critério.

---

### Conclusão

A implementação está conforme o `spec.md` para a Tarefa 3. Todos os critérios de aceite vinculados (CA1, CA2, CA3) e a NFR01 estão atendidos. **Veredito: APROVADO sem apontamentos bloqueantes.**
