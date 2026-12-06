# Parecer de Revisão de Código — Tarefa 3 (CA3)

## Veredito: **APROVADO**

Não foram encontrados apontamentos bloqueantes. A implementação está conforme ao `docs/architecture.md` nos quatro focos da revisão (ID6, ID7, ID8, organização/nomenclatura/módulos).

---

## Evidências por requisito arquitetural

### ID6 — Separação estrita de camadas (Controller → Service → Repository)
Conforme.

- `demands.controller.ts` (diff): o `findOne` apenas delega: `return this.demandsService.findDemandById(id);`. O controller **não importa nem acessa `PrismaService`/`prisma` diretamente** — só lida com request/response e `DemandsService`.
- `demands.service.ts`: `findDemandById` chama `this.demandsRepository.findDemandById(id)` e trata `NotFoundException`. Não há uso direto de Prisma no service.
- `demands.repository.ts`: encapsula todas as queries Prisma (`prisma.demand.findUnique`, `prisma.demand.update`, etc.) via `PrismaService` injetado.
- `demands.module.ts`: fiação correta — `controllers: [DemandsController, ...]`, `providers: [DemandsService, DemandsRepository, ...]`, `imports: [PrismaModule, ProjectsModule]`.

### ID7 — DTOs + ValidationPipe (class-validator, `@ApiProperty`/`@ApiPropertyOptional`)
Conforme.

Novo DTO `apps/api/src/modules/demands/dto/demand-response.dto.ts`:
- Importa e usa `ApiProperty` / `ApiPropertyOptional` do `@nestjs/swagger`.
- Usa class-validator: `@IsUUID`, `@IsString`, `@IsNotEmpty`, `@IsEnum`, `@IsOptional`, `@IsInt`, `@IsDate`.
- Usa `class-transformer` `@Type()` + `@ValidateNested()` para a relação aninhada `project.repository`.
- Expõe os campos de referência do PR como opcionais/nuláveis, exatamente como exige a CA3:
  - `githubPrNumber?: number | null` (`@ApiPropertyOptional()`, `@IsOptional()`, `@IsInt()`)
  - `githubPrUrl?: string | null` (`@ApiPropertyOptional()`, `@IsOptional()`, `@IsString()`)
- Documentação Swagger no controller: `@ApiResponse({ status: 200, type: DemandResponseDto })` no `GET :id`.

### ID8 — Prisma via repositórios (Service não usa Prisma direto)
Conforme.

O service injeta `DemandsRepository` e `ProjectsRepository`; o repositório injeta `PrismaService`. O novo fluxo de CA3 (`findDemandById` → `demandsRepository.findDemandById`) respeita isso. O schema Prisma já possui `githubPrNumber Int?` e `githubPrUrl String?` no model `Demand` (linhas 83–84 de `schema.prisma`), então o repositório consegue ler/gravar a referência sem acessar Prisma fora do repositório.

### Padrões de nomenclatura, pastas e módulos
Conforme.

- Controller, service, repository e module em `apps/api/src/modules/demands/`.
- DTO de resposta em `apps/api/src/modules/demands/dto/demand-response.dto.ts`.
- E2E spec em `apps/api/test/demands.ca3-referencia-pr.e2e-spec.ts`, batendo o padrão `**/*.e2e-spec.ts` do `vitest.config.e2e.ts`.
- Nomes de classes/métodos seguem o padrão existente (`DemandResponseDto`, `findDemandById`, `updateDemandPrReference`, `findOne`).

---

## Observações não-bloqueantes (sugestões, não entram na triagem)

1. **DTO de resposta não é instanciado.** O `findOne` declara `: Promise<DemandResponseDto>` mas retorna o modelo bruto do Prisma (`this.demandsService.findDemandById(id)`). Nenhuma instância de `DemandResponseDto` é criada (não há `plainToInstance`). Funcionalmente o objeto Prisma é estruturalmente compatível e os campos `githubPrNumber`/`githubPrUrl` aparecem na resposta, então a CA3 é satisfeita; no entanto, os decoradores do DTO não são efetivamente aplicados na saída. Sugestão: mapear para `DemandResponseDto` (ex. `plainToInstance`) se o time quiser o contrato de resposta efetivamente aplicado.

2. **Modelo de dados: PR como campo de `Demand` vs. entidade separada.** O glossário da seção 3 do `architecture.md` modela o Pull Request como entidade própria `PullRequest` (`demandId` UK + FK → `Demand`), enquanto a implementação (e o schema) armazena `githubPrNumber`/`githubPrUrl` diretamente em `Demand`. Este desvio precede a Tarefa 3 (veio das tarefas 1/2) e esta tarefa apenas expõe o dado já existente no `GET :id`; portanto não é um bloqueio desta revisão, mas vale alinhar com o glossário se o time decidir modelar a entidade `PullRequest` formalmente.

---

## Conclusão

Todas as exigências do escopo desta revisão (ID6, ID7, ID8, organização/nomenclatura/módulos) estão satisfeitas. Nenhum ponto bloqueante foi identificado.

**APROVADO.**