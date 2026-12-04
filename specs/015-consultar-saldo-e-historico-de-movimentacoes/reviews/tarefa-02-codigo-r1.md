# Parecer do Revisor-Código — Tarefa 2 (Rodada 1)

## Veredito: APROVADO

Não há apontamentos bloqueantes.

### O que foi examinado

| Arquivo | Situação |
|---|---|
| `apps/api/src/modules/credits/saldo.controller.ts` | Novo — `GET /credits/saldo` com `JwtAuthGuard`, `@CurrentUser()`, delega ao Service |
| `apps/api/src/modules/credits/saldo.service.ts` | Novo — `getSaldo(developerId)` devolve `{ saldo: number }`, `0` quando não há saldo |
| `apps/api/src/modules/credits/saldo.repository.ts` | Novo — `findCreditBalanceByDeveloper` via `PrismaService` |
| `apps/api/src/modules/credits/saldo.module.ts` | Novo — `@Module` com `PrismaModule` importado, `SaldoController`, `SaldoService`, `SaldoRepository` |
| `apps/api/src/modules/credits/dto/saldo.response.dto.ts` | Novo — `SaldoResponseDto { saldo: number }` com `@ApiProperty` |
| `apps/api/test/credits.saldo.e2e-spec.ts` | Novo — teste de integração (supertest + Vitest): token válido → 200 com `saldo` não negativo; sem token → 401 |
| `apps/api/src/app.module.ts` | Modificado — importa e registra `SaldoModule` nos `imports` do `AppModule` |

### Avaliação contra `docs/architecture.md`

| Item | Avaliação | Evidência |
|------|-----------|-----------|
| Separação de camadas (ID6) | Conforme | Controller → Service → Repository → Prisma. Controller não acessa Prisma diretamente. |
| Injeção de dependência (ID6) | Conforme | `PaymentsRepository` → `PrismaService`; `PaymentsService` → `PaymentsRepository`. Controller → `PaymentsService`. |
| Guarda JWT (ID9) | Conforme | Rota protegida por `JwtAuthGuard`; sem token → 401. `@CurrentUser()` extrai `userId` do JWT. |
| Nomeação de arquivos | Conforme | Convenção `*.controller.ts`, `*.service.ts`, `*.repository.ts`, `*.module.ts`, `*.response.dto.ts`. |
| DTO de resposta | Conforme | `SaldoResponseDto` com `@ApiProperty`, campo `saldo: number`. |
| Envelopamento de resposta (ID10) | Conforme | `TransformInterceptor` global envolve em `{ data }`; teste acessa `body.data.saldo`. |

### Resultado do teste executado

Comando: `cd apps/api && npx vitest run --config ./vitest.config.e2e.ts test/credits.saldo.e2e-spec.ts`

```
Test Files  1 passed (1)
Tests       2 passed (2)
Duration    2.39s
```

- Com token válido: `200`, `saldo` = 250 (não negativo) → CA1 atendido.
- Sem token: `401`.

O teste nasce vermelho (RED) antes da rota existir (404) e passa (GREEN) depois — TDD verificado.

### Apontamentos bloqueantes

**Nenhum.** A implementação está conforme a spec (CA1) e com `docs/architecture.md` (separação de camadas, guarda JWT, DTO de resposta, injeção de dependência). O teste passa.

### Sugestões (não-bloqueantes, não entram na triagem)

1. **`PrismaModule` redundante em `saldo.module.ts`**: `PrismaModule` já é `@Global()` (app.module.ts). Importá-lo novamente funciona, mas é redundante.
2. **`@UseGuards(JwtAuthGuard)` redundante**: `JwtAuthGuard` já é registrado como `APP_GUARD` global (app.module.ts:62-65), então a rota já está protegida mesmo sem o decorador. É defesa em profundidade, não quebra nada.
3. **`JwtModule` duplicado no teste**: o spec importa `AppModule` (que já registra `JwtModule` via `registerAsync`) e também `JwtModule.register({ secret })`. O Nest deduplica, mas vale avaliar remover o registro duplicado.
4. **Comentário com hífen suave**: `saldo.service.ts` contém "satisfa­zendo CA1" com hífen não-padrão. Cosmético.

---

**Declaração:** sou somente-leitura; não editei nem corrigi nada no trabalho do implementador. O veredito é **APROVADO** com sugestões opcionais listadas acima, que não impedem o avanço para a próxima tarefa.
