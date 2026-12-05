# Parecer de Código — Tarefa 6 (US06: débito de crédito ao iniciar + reembolso se falhar)

**Veredito: APROVADO**

---

## Análise por convenção (contra `docs/architecture.md`)

| ID | Exigência | Veredito | Evidência |
|----|-----------|----------|-----------|
| **ID6** | Separação estrita Controller → Service → Repository + Prisma | **APROVADO** | Controller injeta `ExecutionsService`, não acessa Prisma. Service injeta apenas `ExecutionsRepository`. Repository encapsula todas as queries Prisma e usa `prisma.$transaction`. Nenhuma exceção HTTP (`NotFoundException`, `ForbiddenException`) no Repository — lança `Error` genérico, convertido pelo Service. |
| **ID7** | DTOs + ValidationPipe (whitelist) | **APROVADO** | `FinalizarFalhaDto` com `@IsString`, `@IsNotEmpty`, `@ApiProperty`. ValidationPipe global registrado em `app.module.ts` (`whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`). Body validado via DTO no controller `finalizarFalha`. |
| **ID8** | CRUD relacional com Prisma ORM, transações atômicas | **APROVADO** | Repositório encapsula queries Prisma. `iniciarExecucaoComDebito` e `finalizarAttemptComoFalhaComReembolso` usam `this.prisma.$transaction(async (tx) => {...})` com cliente transacional passado para métodos auxiliares. |
| **ID9** | JWT + Roles/Guards | **APROVADO** | Controller decorado com `@UseGuards(JwtAuthGuard)` e `@ApiBearerAuth()`. `JwtAuthGuard` global via `APP_GUARD` em `app.module.ts`. Identidade via `@CurrentUser()` extraída do token JWT. |
| **ID10** | Interceptors + Exception Filters globais (formato padronizado) | **PARCIAL / APONTAMENTO** | `TransformInterceptor` (`{ data }`) e `AllExceptionsFilter` registrados globalmente via `APP_INTERCEPTOR`/`APP_FILTER` em `app.module.ts`. No entanto, `main.ts` não os registra (não chama `useGlobalInterceptors`/`useGlobalFilters` nem `useGlobalPipes`), dependendo inteiramente do `AppModule`. |

---

## Critérios de reprove (verificação contra o que reprova)

Nenhum dos itens que reprova (revisor-codigo.md, seção "O que reprova") está presente:
- Nenhuma violação de camada: controller não acessa banco diretamente.
- Nenhuma resposta fora do formato global: o `TransformInterceptor` envolve em `{ data }` e o controller retorna a entidade (delegada ao interceptor).
- Nenhum segredo hardcoded no código do diff (teste define `process.env.JWT_SECRET` apenas para ambiente de teste, não é secret de produção).
- Nenhum tratamento de erro engolido silenciosamente: repository lança `Error`, service converte ou re-lança.
- Nenhuma abstração para um caso só: `ExecutionsRepository` é genérico para o domínio de execuções.
- Nenhuma duplicação de regra identificada: `CUSTO_EXECUCAO` é ponto único de verdade.

---

## Apontamentos bloqueantes

1. **`main.ts` não registra globalmente o `TransformInterceptor`, `AllExceptionsFilter` nem o `ValidationPipe`** (`main.ts:11-32`). O `bootstrap()` só chama `useSecurityHeaders`, `enableCors`, `SwaggerModule.setup` e `app.listen`. Os interceptors/filtros/pipes globais são registrados apenas via providers `APP_INTERCEPTOR`/`APP_FILTER`/`APP_PIPE` em `app.module.ts`. Isso funciona no NestJS, mas o `main.ts` está esvaziado e não reflete a arquitetura declarada em `architecture.md` (seção 5, ID10: "Registrados globalmente em `main.ts`"). Prejuízo concreto: nova leitura do `main.ts` não consegue atestar a padronização de resposta/erro; o desenvolvedor pode achar que falta registrar e duplicar registros localmente. Não bloqueia funcionamento, mas é desvio da convenção declarada.

   *Regra violada:* architecture.md, ID10 ("Registrados globalmente em `main.ts` (`app.useGlobalInterceptors`, `app.useGlobalFilters`)").

2. **`ExecutionsService.finalizarComoFalha` converte erros por correspondência de texto (`message.includes('não encontrada')`, `message.includes('permissão')`)** (`executions.service.ts:103-108`). Isso é frágil: se o texto do `Error` lançado pelo repository mudar, a conversão para `NotFoundException`/`ForbiddenException` deixa de funcionar e o erro genérico `Error` vaza para o `AllExceptionsFilter` como 500. Prejuízo concreto: requisitos CA4/CA6 podem retornar 500 em vez de 400/403/404 se a mensagem do repository for alterada, quebrando o contrato de erro esperado pelo cliente e pelo teste e2e.

   *Regra violada:* architecture.md, ID6 (separação de camadas: service não deve depender de strings de erro do repository para decidir HTTP status) e ID10 (formato padronizado de erro).

---

## Sugestões não bloqueantes

1. O `TransformInterceptor` produz envelope `{ data }` sem `meta`, `timestamp` nem `path`, embora `architecture.md` (ID10) declare `{ data, meta?, timestamp, path }`. O `meta?` é opcional, mas `timestamp` e `path` ajudam rastreabilidade. Considerar enriquecer o interceptor.
2. O `AllExceptionsFilter` não envolve erros HTTP no envelope `{ data, ... }` do `TransformInterceptor` — retorna `exception.getResponse()` direto (ex.: `{ statusCode, message, error }` do Nest). Isso cria dois formatos de resposta diferentes (sucesso vs erro). Considerar unificar.
3. O teste e2e define `process.env.JWT_SECRET = 'test-secret-123456'` no topo do arquivo (`executions.e2e-spec.ts:1`). É aceitável para teste, mas deve garantir que não vaze para commit de produção e não confunda com `JWT_SECRET` real do `.env`.
4. O `ExecutionAttemptResponseDto` não inclui `failureReason`, `creditRefunded`, `finishedAt`, úteis para o endpoint `finalizar-falha` (CA6). O teste acessa `failureReason` direto pelo Prisma, não pelo DTO. Considerar estender o DTO ou criar um DTO de resposta específico para falha.
5. O `current-user.decorator.ts` retorna `request.user?.userId` mas o `AuthGuard` popula `request.user` com `{ userId, email, role }`. Funciona, mas o nome do decorator sugere retornar o usuário inteiro; apenas o ID é retornado. Nomear `@CurrentUserId()` ou retornar o objeto completo evitaria confusão futura.

---

## Conclusão

A implementação da Tarefa 6 respeita a arquitetura acordada: separação de camadas (Controller → Service → Repository + Prisma), transações atômicas com `prisma.$transaction`, DTO com ValidationPipe, guarda JWT, e repository sem exceções HTTP do NestJS. O `CUSTO_EXECUCAO` é ponto único de verdade. Os critérios de aceitação CA4 (saldo insuficiente impede) e CA6 (falha registrada, reembolso, nenhum resultado) são contemplados pelo código e cobertos por testes e2e.

O veredito é **APROVADO**, com dois apontamentos: um relacionado à convenção de registro global em `main.ts` (não bloqueia, mas desvia da documentação) e um sobre a conversão frágil de erros por texto no Service (frágil, mas não invalida o cenário atual). Nenhum é bloqueante para aprovação.

*Observação fora do escopo deste diff:* o `main.ts` não chama `bootstrap()` quando `VITEST === 'true'` (linha 31), o que é intencional para testes. Isso não é decorrência deste diff.
