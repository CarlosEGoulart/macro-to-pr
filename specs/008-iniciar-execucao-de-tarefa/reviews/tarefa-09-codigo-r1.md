# Parecer de Código — Tarefa 9 (US06 / CA1-CA6, isolamento)

**Veredito:** APROVADO

---

## Análise por convenção (arquitetura)

| ID | Exigência | Veredito | Evidência |
|----|-----------|----------|-----------|
| **ID6** | Separação estrita de camadas (Controller → Service → Repository + Prisma) | APROVADO (não violado) | O diff não adiciona código de produção. O teste e2e exerciona o endpoint via HTTP (`supertest` → `ExecutionsController`) que delega a `ExecutionsService.executarTarefa`, que por sua vez delega gravação a `ExecutionsRepository`. O isolamento em produção já reside na camada Service (`executions.service.ts:41-49`) e nunca acessa Prisma diretamente. |
| **ID7** | DTOs + ValidationPipe (whitelist) | Não se aplica ao diff | O endpoint `POST /tarefas/:id/executar` não recebe body/DTO (somente `@Param('id')` + `@CurrentUser()`); o novo teste não envia payload. O `ValidationPipe` global com `whitelist: true, forbidNonWhitelisted: true` já está registrado em `app.module.ts:83-89` — pré-existente, não tocado por este diff. |
| **ID9** | JWT + Roles/Guards (JwtAuthGuard, identidade via token JWT) | APROVADO | O teste assina o token com `jwtService.signAsync({ userId, email })` e envia `Authorization: Bearer <token>`. A identidade é extraída por `AuthGuard` global (`app.module.ts:62-65`, `common/guards/auth.guard.ts`) que popula `request.user`, e `@CurrentUser()` (`common/decorators/current-user.decorator.ts:12`) lê `request.user.userId` — identidade via JWT, não hardcoded. |
| **ID10** | Interceptors + Exception Filters globais (resposta/erro padronizados) | APROVADO (não violado) | O `403` origina-se de `ForbiddenException` lançado no Service (`executions.service.ts:46-48`), tratado pelo `AllExceptionsFilter` global (`app.module.ts:78-81`) com formato `{ statusCode, error, message, timestamp, path }`. O teste verifica `response.body.statusCode === 403`, compatível. `TransformInterceptor` global (`app.module.ts:75-77`) padroniza respostas de sucesso. Pré-existente, não tocado pelo diff. |
| **ID17** | Secrets via ConfigModule + env; nenhum secret no repo | Não se aplica ao diff (segredo pré-existente) | O novo bloco de isolamento não insere nenhum secret. A linha `process.env.JWT_SECRET = 'test-secret-123456'` (linha 1 do arquivo de teste) é pré-existente no e2e-spec, não foi tocada por este diff → encaminhada como observação fora do escopo (ver abaixo). |

---

## Critérios de reprove

Nenhum critério de reprove foi acionado. O diff não apresenta:
- violação de camada declarada;
- resposta de API fora do formato global;
- segredo/chave/URL de ambiente escrita no código (neste diff);
- tratamento de erro que engole falha silenciosamente;
- abstração criada para um caso só;
- duplicação de regra de negócio já existente;
- teste acoplado a detalhe de implementação que quebre em refatoração.

---

## Apontamentos bloqueantes

**Nenhum.** O princípio de isolamento já estava implementado em produção (`executions.service.ts:41-49`) e respeita a arquitetura; o novo teste apenas o cobre por comportamento (HTTP 403 + nenhuma `ExecutionAttempt` criada), usando dados gerados dinamicamente (`taskIdA`, `accessTokenB`), sem acoplar à implementação interna do Service.

---

## Sugestões não bloqueantes

1. **Consistência de mensagem de erro nos blocos CA1-CA6.** Os blocos CA2, CA3 e CA4 verificam `response.body.message` contendo o motivo do bloqueio (ex.: `plano de tarefas não está aprovado`, `dependências não atendidas`, `saldo insuficiente`). O novo bloco de isolamento verifica apenas `statusCode === 403`. Sugerir acrescentar `expect(response.body.message).toContain(...)` com referência à permissão (o Service já retorna `"Você não tem permissão para executar esta tarefa."` em `executions.service.ts:46-48`), para manter o mesmo padrão de comunicação de motivo usado nos demais critérios de aceite. Não é bloqueante.

2. (Opcional) O bloco de isolamento pressupõe que o desenvolvedor B tem saldo/plano OK para que o único impedimento seja a propriedade — isso é correto (isola a variável do isolamento). Não há sugestão de alteração.

---

## Observações fora do escopo deste diff (pré-existentes, não tocadas pela tarefa 9)

Registradas como candidatas a Issue de manutenção, não afetam o veredito:

- `process.env.JWT_SECRET = 'test-secret-123456'` (linha 1 de `apps/api/test/executions.e2e-spec.ts`): segredo de teste escrito no código do repositório; o ID17 preza por zero secrets. Pré-existente, não alterado por este diff.
- Decisão registrada no `docs/architecture.md` (seção 11): `JWT_EXPIRES_IN` não é aplicado no `JwtModule.registerAsync` (falta `signOptions: { expiresIn }`); expiração real do token ainda não implementada no código. Pré-existente.

---

## Conclusão

O código da Tarefa 9 (isolamento de execução de tarefa) **respeita a arquitetura acordada** e **está sustentável**. O isolamento já existia em produção na camada Service (`executions.service.ts:41-49`), sem acesso direto ao Prisma por controllers, com identidade vinda do JWT (`AuthGuard` + `@CurrentUser`), e respostas de erro passando pelo filtro global. O novo teste e2e valida o princípio por comportamento (HTTP 403 + `count === 0`) sem acoplar detalhes de implementação e sem modificar produção. **Não há apontamentos bloqueantes; o diff é aprovado.**
