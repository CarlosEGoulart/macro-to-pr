# PARECER DE CÓDIGO — Tarefa 6, rodada 1

**Veredito: APROVADO (sem apontamentos bloqueantes)**

A implementação de `PATCH /plans/:id/reject` está integralmente conforme o `docs/architecture.md` para esta tarefa. Não há violações de camada, nem inconsistências de nomenclatura nem de máquina de estados.

## Análise item por item

| # | Verificação | Status | Evidência |
|---|-------------|--------|-----------|
| 1 | Controller injeta apenas Service, nunca Repository diretamente (ID6) | ✅ | `plans.controller.ts` injeta somente `DemandsService` e chama `this.demandsService.rejectPlan(id, developerId, rejectPlanDto.rejectionReason)`. Não acessa Prisma nem `DemandsRepository`. |
| 2 | Service valida regra de negócio e delega persistência ao Repository | ✅ | `demandsService.rejectPlan` valida em ordem: (1) plano existe via `findTaskPlanById` → `NotFoundException`; (2) pertence ao `developerId` do `@CurrentUser()` via `taskPlan.demand.project.developerId` → `ForbiddenException` (NFR01); (3) status é `Generated` → `BadRequestException`. Depois delega persistência a `this.demandsRepository.rejectTaskPlan(...)`. |
|   |   |   | `findTaskPlanById` carrega `demand → project { developerId }` (repository, linhas 42–61), então a navegação `taskPlan.demand.project.developerId` no service é segura. |
| 3 | Repository encapsula Prisma com `$transaction` atômico (TaskPlan + Demand) | ✅ | `rejectTaskPlan` (repository, linhas 106–141) usa `this.prisma.$transaction(async (prisma) => {...})`. Dentro: `taskPlan.update` (status `Rejected`, `rejectionReason`, `rejectedAt`) + `demand.update` (status `AwaitingNewPlan`), tudo na mesma transação. Retorna o plano com tarefas. |
| 4 | Nomes PT→EN corretos | ✅ | Entidades/DTOs em EN: `TaskPlan`, `Demand`, `Project`, `TaskPlanStatus`, `DemandStatus`, `RejectPlanDto`, `RejectPlanResponseDto`. Mensagens de exceção em PT são de usuário (aceitáveis, não violam arquitetura). |
| 5 | `@ApiBearerAuth()` e `@ApiOperation` para Swagger (ID14) | ✅ | Classe tem `@ApiBearerAuth()` (nível de classe, herdado da Tarefa 5). Método tem `@ApiOperation({ summary: 'Rejeita um Plano de Tarefas' })` + quatro `@ApiResponse` (200, 400, 401, 403, 404). |
| 6 | `JwtAuthGuard` protege a rota; sem token → 401 (ID9) | ✅ | Classe decorada com `@UseGuards(JwtAuthGuard)`. E2E especifica e confirma `401` sem token. |
| 7 | Violação de camada | ✅ | Nenhuma. Controller → Service apenas; Service → Repository apenas (não toca Prisma); Repository → Prisma apenas. Fluxo `Controller → Service → Repository → Prisma` respeitado (ID6). |
| 8 | Estados de máquina coerentes com glossário | ✅ | `TaskPlan: Generated → Rejected` (`TaskPlanStatus.Rejected`, com `rejectionReason` e `rejectedAt`). `Demand: AwaitingPlanApproval → AwaitingNewPlan` (`DemandStatus.AwaitingNewPlan`). Glossário (seção 3): `TaskPlan` status `Generated|Approved|Rejected`; `Demand` status inclui `AwaitingNewPlan`. Tarefas não são alteradas (permanecem `Pending`). |
| 9 | Mesmo controller da Tarefa 5 (`plans.controller.ts`) | ✅ | Alteração em `plans.controller.ts`, método `@Patch(':id/reject')`, não criou `demands.controller.ts`. |

## Apontamentos

Nenhum. Todos os nove itens de verificação estão conformes. Não há apontamentos bloqueantes.

## Sugestões (não bloqueantes, opcionais)

1. No service, após `rejectTaskPlan` há um `if (!updated) throw new NotFoundException(...)`. Como a existência já foi validada no início via `findTaskPlanById`, este é um check defensivo de condição de corrida — não é necessário, mas não é incorreto. Pode ser mantido ou removido a critério da equipe.
2. As mensagens de exceção estão em português do Brasil (`'Plano de tarefas não encontrado.'`, etc.). Isso é aceitável para respostas ao cliente; não afeta a arquitetura.

## Conclusão

A implementação está conforme o `docs/architecture.md` para a Tarefa 6 (`PATCH /plans/:id/reject`, contrato US05). Respeita a separação estrita de camadas (ID6), encapsulamento de Prisma no repository com transação atômica (ID8), proteção por `JwtAuthGuard` (ID9), documentação Swagger com `@ApiBearerAuth()`/`@ApiOperation` (ID14), nomenclatura PT→EN do glossário, e a máquina de estados `TaskPlan: Generated→Rejected` / `Demand: AwaitingPlanApproval→AwaitingNewPlan`. Segue o mesmo padrão da Tarefa 5 (`plans.controller.ts`, `DemandsService`, `DemandsRepository`).

**Veredito final: APROVADO sem apontamentos.**
