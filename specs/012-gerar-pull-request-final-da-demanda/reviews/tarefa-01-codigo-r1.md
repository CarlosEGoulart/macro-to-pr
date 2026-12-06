# Parecer de Código — Tarefa 1

**Veredito:** APROVADO

## Apontamentos (bloqueiam)

Nenhum. O diff respeita todos os itens de `docs/architecture.md` em escopo para esta tarefa:

| ID | Exigência | Avaliação no diff |
|---|---|---|
| **ID6** | Separação estrita Controller → Service → Repository → Prisma; Controller nunca acessa Prisma | `demands.controller.ts:73-87` delega para `this.demandsService.gerarPullRequestFinal`; o serviço só chama `this.demandsRepository.*` (`demands.service.ts:201,238`); o repositório é o único a usar `this.prisma` (`demands.repository.ts:198,225`). |
| **ID7** | DTOs com class-validator + `@ApiProperty`; ValidationPipe global (whitelist) | `GerarPrResponseDto` tem `@ApiProperty` + `@IsInt`/`@IsString` (`dto/gerar-pr.dto.ts:16-28`). `APP_PIPE` `ValidationPipe({whitelist:true, forbidNonWhitelisted:true, transform:true})` está registrado globalmente em `app.module.ts:82-89`. |
| **ID8** | Prisma só via repositórios; `PrismaService` provider global; Service sem Prisma direto | `DemandsRepository` injeta `PrismaService` (`demands.repository.ts:2,14`); `DemandsService` não importa nem toca Prisma. `PrismaModule` é global (arquitetura existente). |
| **ID9** | JWT + `JwtAuthGuard` + `@CurrentUser`; endpoint protegido, identifica o desenvolvedor | Controller com `@UseGuards(JwtAuthGuard)` + `@ApiBearerAuth()` em nível de classe (`demands.controller.ts:22-23`); `@CurrentUser() userId` no endpoint (`demands.controller.ts:83`). `JwtAuthGuard` também registrado como `APP_GUARD` global (`app.module.ts:66-69`). |
| **ID10** | Interceptores/filtros globais; resposta/erros padronizados, não reimplementados | O serviço lança `NotFoundException`/`ForbiddenException`/`BadRequestException` (ex.: `demands.service.ts:202,207,222`) — tratados por `AllExceptionsFilter` (`APP_FILTER`, `app.module.ts:78-81`) e resposta formatada por `TransformInterceptor` (`APP_INTERCEPTOR`, `app.module.ts:74-77`). Nada reimplementado no endpoint. |
| **ID14** | Swagger: DTOs com `@ApiProperty` | `@ApiOperation`/`@ApiResponse({type: GerarPrResponseDto})` no controller (`demands.controller.ts:75-80`); `@ApiProperty` no DTO de resposta (`dto/gerar-pr.dto.ts:16`). |

Banco: não há novo modelo. Apenas colunas `githubPrNumber`/`githubPrUrl` adicionadas à entidade `Demand` existente (`schema.prisma`, `migration.sql`), conforme a missão da tarefa.

## Sugestões (não bloqueiam)

1. **Código morto: `_diffAgregado` calculado e descartado** — `apps/api/src/modules/demands/demands.service.ts:229`
   - `const _diffAgregado = diffs.join('\n');` é computado e nunca usado; o agregado de diffs exigido pela CA1 não é retornado nem persistido. Não fere nenhum ID de `architecture.md`, mas deixa código morto que prejudica a sustentabilidade. (Cabe ao revisor de conformidade avaliar se a CA1 exige o diff agregado na resposta.)

2. **DTO de entrada vazio e não usado** — `apps/api/src/modules/demands/dto/gerar-pr.dto.ts:9`
   - `GerarPrDto` é uma classe vazia, exportada, mas nunca importada pelo controller nem pelo service (o endpoint não recebe corpo; o `id` vem da rota `:id`). Pode ser removido se não há intenção de corpo de requisição.

## Observações fora do escopo deste diff

- Nenhuma violação de camada foi encontrada no diff; não há apontamentos bloqueantes.
- Nota de conformidade (não de arquitetura): a `spec.md` especifica a rota `POST /demandas/:id/gerar-pr`, enquanto a implementação expôs `POST /demands/:id/gerar-pr` (`@Controller('demands')` em `demands.controller.ts:24` + `@Post(':id/gerar-pr')` na linha 73). `architecture.md` (seção 6) não define tabela de endpoints, portanto não é violação de ID; cabe ao revisor de conformidade avaliar contra o spec aprovado.
- Nota de alinhamento futuro: o glossário de `architecture.md` modela `PullRequest` como entidade própria (seção 3, relação 16), enquanto esta issue armazena a referência do PR em colunas na entidade `Demand` existente — decisão autorizada pela missão da tarefa ("Não há novo modelo de banco"); o alinhamento com a entidade `PullRequest` fica para quando ela for implementada.

---

Não modifiquei nenhum arquivo, conforme a restrição de somente leitura do subagente `revisor-codigo`.
