# Parecer de Código — Tarefa 6 (US06: débito de crédito ao iniciar + reembolso se falhar) — Reexecução

**Veredito:** REPROVADO

## Análise por convenção

| ID | Exigência | Veredito | Evidência |
|----|-----------|----------|-----------|
| **ID6** | Separação estrita de camadas (Controller → Service → Repository + Prisma) | REPROVADO | `apps/api/src/modules/executions/executions.repository.ts:1` importa `NotFoundException, ForbiddenException` de `@nestjs/common` e as lança nas linhas 269-271 e 275-277. O repository (camada de dados/infra) não deveria conhecer exceções HTTP da camada web. |
| **ID7** | DTOs + ValidationPipe (whitelist) | APROVADO | `dto/finalizar-falha.dto.ts` usa `@IsString`, `@IsNotEmpty`, `@ApiProperty`; controller injeta `@Body() dto: FinalizarFalhaDto`. |
| **ID8** | CRUD relacional com Prisma ORM, transações atômicas com `prisma.$transaction` | APROVADO | `iniciarExecucaoComDebito` (repo:228-250) e `finalizarAttemptComoFalhaComReembolso` (repo:260-304) usam `this.prisma.$transaction`. Repositórios encapsulam queries Prisma. |
| **ID9** | JWT + Roles/Guards (`JwtAuthGuard`, identidade via token JWT) | APROVADO | `executions.controller.ts:18` usa `@UseGuards(JwtAuthGuard)` e `@CurrentUser()` para identidade. |
| **ID10** | Interceptors + Exception Filters globais (formato padronizado de erro/resposta) | REPROVADO | `executions.controller.ts:56-62` retorna objeto literal `{ id, taskId, status, startedAt, creditConsumed }` diretamente, sem garantir envelope `{ data, meta?, timestamp, path }`. O teste `executions.e2e-spec.ts:1029` usa fallback `response.body.data ?? response.body`, revelando que o envelope global não é garantido. |
| **ID17** | Secrets via ConfigModule + env. Nenhum secret no repo. | APROVADO | `process.env.JWT_SECRET = 'test-secret-123456'` foi removido do teste (diff mostra remoção da linha 1). Não há segredo hardcoded no diff. |

## Critérios de reprove (violações encontradas)

Conforme o `.agents/agents/revisor-codigo.md`, reprova-se por:
1. **Violação de camada** declarada no `architecture.md` (ID6): repository acessando/lançando tipos da camada web (`NotFoundException`, `ForbiddenException` do `@nestjs/common`).
2. **Resposta de API fora do formato global** (ID10): ausência de envelope padronizado `{ data, meta?, timestamp, path }` na resposta de `finalizarFalha`, com incerteza evidenciada pelo fallback do teste.

## Apontamentos bloqueantes

### 1. Violação de camada — Repository lança exceções HTTP do NestJS
**Arquivo:** `apps/api/src/modules/executions/executions.repository.ts:1, 269-271, 275-277`  
**Regra violada:** ID6 (Separação estrita de camadas: Controller → Service → Repository + Prisma).  
**Prejuízo concreto:** O repository, que pertence à camada de dados/infraestrutura, importa e lança exceções HTTP (`NotFoundException`, `ForbiddenException`) do `@nestjs/common`. Isso acopla a camada de persistência ao framework web (NestJS), impossibilitando o reuso ou teste isolado do repository fora desse contexto e mistura responsabilidades (consulta de dados + contrato de resposta HTTP). Exceções de negócio ("não encontrado", "proibido") deveriam ser tratadas no Service, que então mapeia para exceções HTTP.

### 2. Resposta fora do formato global / envelope incerto
**Arquivo:** `apps/api/src/modules/executions/executions.controller.ts:56-62` e `apps/api/test/executions.e2e-spec.ts:1029`  
**Regra violada:** ID10 (Interceptors + Exception Filters globais — formato padronizado `{ data, meta?, timestamp, path }`).  
**Prejuízo concreto:** O método `finalizarFalha` monta e retorna um objeto literal direto em vez de confiar no `ResponseInterceptor` global. O teste precisa do fallback `response.body.data ?? response.body`, o que indica que o envelope não é aplicado de forma consistente. Clientes (frontend) não podem confiar em um contrato de resposta estável, quebrando o padrão definido na arquitetura.

## Sugestões não bloqueantes

- **Acoplamento do teste a detalhe de implementação do banco:** `executions.e2e-spec.ts` cria dados diretamente via Prisma, acessa campos internos do schema (`creditConsumed`, `creditRefunded`, `finishedAt`, `failureReason`) e usa `Date.now()` para unicidade de nomes. Qualquer mudança no schema Prisma quebra o teste. Sugestão: abstrair criação de fixtures e verificar principalmente pelo contrato de resposta da API.
- **Duplicação de blocos de limpeza:** os blocos `deleteMany` em `beforeAll`/`afterAll` se repetem em cada `describe` (ex.: CA1/CA2/CA3/CA4/CA6). Sugestão: extrair um helper de limpeza reutilizável.
- **`CUSTO_EXECUCAO = 1` hardcoded:** `execution-credit.constant.ts:8` fixa o custo em código. Não é segredo (ID17 não se aplica), mas é regra de negócio. Sugestão: avaliar se o custo deve vir de `ConfigModule`/env para permitir variação por ambiente sem deploy.
- **Montagem manual do DTO de resposta no controller:** `executions.controller.ts:56-62` constrói o objeto de resposta à mão. Sugestão: o Service retornar o domínio/DTO pronto e o controller repassá-lo, evitando duplicação de mapeamento.

## Conclusão

O código cumpre os critérios de negócio CA4 (saldo insuficiente já estava coberto) e CA6 (falha registrada, crédito reembolsado, nenhum `ExecutionResult` criado), respeita ID7 (DTO com validação), ID8 (transações atômicas via `prisma.$transaction`), ID9 (JwtAuthGuard + identidade via token) e ID17 (nenhum segredo no repositório após remoção do `JWT_SECRET` hardcoded).

Contudo, apresenta duas violações que são **critérios de reprove** do revisor-código: (1) o Repository lança exceções HTTP do NestJS, violando a separação de camadas (ID6); e (2) a resposta do endpoint `finalizar-falha` foge do envelope padronizado global (ID10), evidenciado pelo fallback no teste.

**Veredito final: REPROVADO.** Os apontamentos bloqueantes devem ser corrigidos antes de novo parecer.
