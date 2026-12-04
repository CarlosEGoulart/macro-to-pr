# Parecer do Revisor-Código — Tarefa 4 (Rodada 1)

## Veredito: APROVADO

Não há apontamentos bloqueantes. A implementação está conforme `docs/architecture.md` e atende a CA6.

---

## 1. O que foi examinado

Diff contra `a76721bfd4f42c47a4289016bf3396e3aa67ca6e` focado nos arquivos da Tarefa 4:

| Arquivo | Situação |
|---|---|
| `apps/api/src/modules/credits/saldo.service.ts` | Modificado — `getSaldo()` lança `NotFoundException` (404) quando `Payment`/`CreditBalance` não existe para o `developerId` autenticado |
| `apps/api/src/modules/credits/movimentacoes.service.ts` | Modificado — `listarMovimentacoes(developerId)` filtra `CreditMovement` por `developerId` do JWT; retorna lista vazia `[]` quando não há movimentos |
| `apps/api/src/modules/credits/saldo.controller.ts` | Novo — rota `GET /credits/saldo` (200), protegida por `JwtAuthGuard`, recebe `@CurrentUser() developerId` |
| `apps/api/src/modules/credits/movimentacoes.controller.ts` | Novo — rota `GET /credits/movimentacoes` (200), protegida por `JwtAuthGuard`, recebe `@CurrentUser() developerId` |
| `apps/api/src/modules/credits/saldo.repository.ts` | Novo — `findCreditBalanceByDeveloper(developerId)` com `PrismaService` |
| `apps/api/src/modules/credits/movimentacoes.repository.ts` | Novo — `findMovimentacoesByDeveloperId(developerId)` com `PrismaService` |
| `apps/api/src/modules/credits/saldo.module.ts` | Novo — `SaldoModule` com `PrismaModule`, controller, service, repository |
| `apps/api/src/modules/credits/movimentacoes.module.ts` | Novo — `MovimentacoesModule` com `PrismaModule`, controller, service, repository |
| `apps/api/src/modules/credits/dto/saldo.response.dto.ts` | Novo — `SaldoResponseDto` com `saldo: number` + `@ApiProperty` |
| `apps/api/src/modules/credits/dto/movimentacoes.response.dto.ts` | Novo — `MovimentacaoResponseDto` com 7 campos + `@ApiProperty` |
| `apps/api/src/modules/credits/payments.module.ts` | Modificado — importou e registrou `SaldoModule` e `MovimentacoesModule` |
| `apps/api/test/credits.e2e-spec.ts` | Modificado — 2 novos testes de CA6 (saldo → 404 para outro dev; movimentações → lista vazia para outro dev) |

### Conformidade com `docs/architecture.md`

| Item | Avaliação | Evidência |
|------|-----------|-----------|
| **ID6** — Separação Controller → Service → Repository + Prisma | Conforme | Controller só delega ao Service; Service só usa Repository; Repository usa `PrismaService` |
| **ID6** — Injeção de dependência | Conforme | `MovimentacoesController` injeta `MovimentacoesService`; `MovimentacoesService` injeta `MovimentacoesRepository` |
| **ID9** — JWT + `JwtAuthGuard`; somente dono do pedido | Conforme | `JwtAuthGuard` é `APP_GUARD` global (e também aplicado em classe nos controllers). `@CurrentUser()` devolve `userId` (string) usado como `developerId`. Isolamento via `developerId` do token em `findCreditBalanceByDeveloper` / `findMovimentacoesByDeveloperId` |
| **ID7** — DTOs + `class-validator` | Conforme | DTOs com `@IsString`, `@IsNotEmpty`, `@IsOptional` etc. |
| **ID10** — Interceptor de resposta + filtro de exceção globais | Conforme | `APP_INTERCEPTOR` (`TransformInterceptor`) e `APP_FILTER` (`AllExceptionsFilter`) registrados globalmente. O teste acessa `response.body.data.*`, consistente com o envelope `{data, ...}`. |

### Resultado do teste executado

Comando: `cd apps/api && npx vitest run --config ./vitest.config.e2e.ts test/credits.e2e-spec.ts`

```
Test Files  1 passed (1)
Tests       13 passed (13)
Duration    3.63s
```

- `npx vitest run --config ./vitest.config.e2e.ts test/credits.e2e-spec.ts` → 13/13 passando.
- Os 2 novos testes de CA6 passaram:
  1. `deve retornar 404 quando outro desenvolvedor consulta o saldo (CA6)` — outro desenvolvedor (sem `CreditBalance`) recebe 404.
  2. `deve retornar lista vazia quando outro desenvolvedor consulta o histórico (CA6)` — outro desenvolvedor recebe `[]` enquanto o desenvolvedor autenticado possui movimentações.

### Apontamentos bloqueantes

**Nenhum.** A implementação está conforme a spec (CA6) e com `docs/architecture.md` (separação de camadas, JWT, DTOs, injeção de dependência, isolamento por `developerId` do token).

### Sugestões (não-bloqueantes, não entram na triagem)

1. **Mensagem de erro 404 confunde "não encontrado" com "sem permissão":** `saldo.service.ts` lança `NotFoundException` (404) quando `CreditBalance` não existe para o `developerId`. Quando um desenvolvedor consulta seu próprio saldo inexistente, o 404 é "não encontrado", não "sem permissão". Se no futuro o endpoint aceitasse um `developerId` explícito, um `ForbiddenException` (403) seria mais semântico para o caso de tentativa de acesso a dados alheios.

2. **O teste de CA6 testa "desenvolvedor sem dados" em vez de "acesso a dados alheios":** Como não há parâmetro para informar outro `developerId`, o teste não consegue simular B tentando consultar o saldo/histórico de A. O isolamento é garantido pela arquitetura (o `developerId` vem do token JWT), mas o teste nomeia "outro desenvolvedor consulta o saldo" quando na prática B consulta seu próprio saldo vazio.

3. **`@UseGuards(JwtAuthGuard)` redundante:** `JwtAuthGuard` já está registrado como `APP_GUARD` global (e também aplicado em classe no controller). O decorador adicional não adiciona funcionalidade, apenas duplicidade inofensiva.

4. **`PrismaModule` importado nos módulos de feature:** `SaldoModule` e `MovimentacoesModule` importam `PrismaModule`, que já é global. Funciona, mas é redundante.

---

**Declaração:** sou somente-leitura; não editei nem corrigi nada no trabalho do implementador. O veredito é **APROVADO** com sugestões opcionais listadas acima, que não impedem o avanço para a próxima tarefa.
