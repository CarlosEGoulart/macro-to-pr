# PARECER DE CÓDIGO — Tarefa 3, rodada 1

**Veredito: APROVADO** (sem apontamentos bloqueantes)

## Justificativa do veredito

O diff implementa `POST /demands/:id/plans` (CA1, CA2, CA3) em Controller, Service e Repository, respeitando a camada definida no `docs/architecture.md`. O fluxo fica `Controller → Service → Repository/TaskPlanService → Prisma`, sem que o Controller toque no banco. Os guardas de autenticação, DTOs validados, decoradores Swagger e nomes PT→EN estão todos corretos. Os testes e2e confirmam o comportamento esperado (201 sucesso, 401 sem token, 404 demanda inexistente, 403 fora do dono, 400 fora de Draft).

---

## Apontamentos (bloqueantes)

**Nenhum.** Não há apontamentos que reprovem a tarefa.

---

## Sugestões (não bloqueantes, opcionais)

1. **Validação de "está em Draft" e "tem título/descrição" delegada ao TaskPlanService.** O `DemandsService.generatePlan` checa existência (`NotFoundException`) e propriedade (`ForbiddenException`), mas a checagem de `status === 'Draft'` e de título/descrição não aparece neste diff — elas são aplicadas pelo `TaskPlanService` (código da Tarefa 2, não modificado aqui) e garantidas pelo `CreateDemandDto` na criação. A regra *é* aplicada (o e2e "deve retornar 400 quando a demanda não está em Draft (CA3)" passa), mas fica fora do `DemandsService`. Se a intenção é que o `DemandsService` seja o único dono de todas as regras de negócio do endpoint, considere trazer a checagem de Draft para cá. Não é bloqueio: a regra está sendo respeitada dentro da camada de serviço.
   - Referência: architecture.md seção 5, ID6 (Service detém a regra de negócio).

2. **Nome do método do repositório é ligeiramente impreciso.** `findDemandByIdAndDeveloper(id, developerId)` não filtra por `developerId` no `where` — ele apenas inclui o projeto e devolve o `developerId`, deixando a checagem de propriedade para o Service. Funciona, mas o nome sugere filtro que não existe. Sugestão: renomear para `findDemandByIdWithProject` ou similar. Preferência de nomenclatura, não quebra de arquitetura.
   - Evidência: `apps/api/src/modules/demands/demands.repository.ts`, novo método `findDemandByIdAndDeveloper`.

3. **Transação atômica (`prisma.$transaction`) não verificável neste diff.** A persistência atômica de plano + tarefas + dependências ocorre dentro do `TaskPlanService.generatePlan`, que é código da Tarefa 2 e não foi alterado nesta rodada. O `architecture.md` (ID8) exige `prisma.$transaction([])` para persistência atômica. Não posso afirmar que esteja ou não presente, pois não está no escopo deste diff. Recomendo confirmar no `TaskPlanService` (Tarefa 2) que a criação de `TaskPlan` + `Task`s + `TaskDependency`s é feita dentro de `$transaction`.
   - Referência: architecture.md seção 5, ID8.

---

## Verificações ponto a ponto (contra o architecture.md)

| # | Checkpoint | Status | Evidência |
|---|------------|--------|-----------|
| 1 | Controller injeta só Service, nunca Repository direto (ID6) | ✅ | `demands.controller.ts` constrói apenas `DemandsService`; nenhuma injeção de repositório/Prisma. |
| 2 | Service valida regra de negócio e delega persistência ao TaskPlanService | ✅ | `demands.service.ts` `generatePlan`: existe → `NotFoundException`; pertence ao dev → `ForbiddenException`; depois `this.taskPlanService.generatePlan(demandId)` para persistência. |
| 3 | Repository encapsula queries Prisma; novos métodos de leitura OK | ✅ | `demands.repository.ts`: `findDemandByIdAndDeveloper` e `findTaskPlanById` usam `this.prisma.*`; criações continuam em `createTaskPlan` (Tarefa 2). |
| 4 | DTO com class-validator + `@ApiProperty`/`@ApiPropertyOptional` (ID7) | ✅ | `dto/task-plan.dto.ts` novo: `@IsUUID`, `@IsString`, `@IsNotEmpty`, `@IsEnum`, `@IsInt`, `@IsArray`, `@ValidateNested`, `@Type`, `@ApiProperty`, `@ApiPropertyOptional`. |
| 5 | Endpoint com `@ApiBearerAuth()` e `@ApiOperation` (ID14) | ✅ | `demands.controller.ts`: `@ApiBearerAuth()` em classe, `@ApiOperation({ summary: '...' })` e `@ApiResponse` no método `generatePlan`. |
| 6 | `JwtAuthGuard` global protege a rota; sem token → 401 (ID9) | ✅ | `@UseGuards(JwtAuthGuard)` em classe do controller; e2e "deve retornar 401 ... sem token (ID9)" confirma 401. |
| 7 | Nomes PT→EN corretos (Glossário seção 3) | ✅ | Uso consistente de `Demand`, `Task`, `TaskPlan`, `TaskDependency` (dto e repository). Nenhum termo em PT vazando no código. |
| 8 | Sem violação de camada | ✅ | Nenhum controller acessa Prisma; serviço não injeta repository de outra camada de forma inadequada; dependências todas injetadas via construtor. |
| 9 | `prisma.$transaction` para persistência atômica (ID8) | ⚠️ | Fora deste diff (TaskPlanService da Tarefa 2). Verificar separadamente. |

---

## Conclusão

Sim. A implementação da Tarefa 3 (`POST /demands/:id/plans`) está conforme o `docs/architecture.md` para esta tarefa: camadas respeitadas (ID6), DTOs validados e documentados (ID7, ID14), guarda JWT aplicado com 401 sem token (ID9), nomes PT→EN corretos (Glossário), e nenhuma violação de camada. A única ressalva é que o uso de `prisma.$transaction` (ID8) não pode ser confirmado neste diff porque reside no `TaskPlanService` da Tarefa 2 — recomendação de conferência, não reprovação.

**Sem apontamentos bloqueantes. O veredito é APROVADO.**
