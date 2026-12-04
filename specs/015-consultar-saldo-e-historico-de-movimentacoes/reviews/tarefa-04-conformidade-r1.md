# Parecer do Revisor-Conformidade — Tarefa 4 (Rodada 1)

**Veredito: APROVADO**

### Escopo analisado (revisor-conformidade)

| Item | Situação | Onde |
|------|----------|------|
| CA6 — consultar Saldo/ histórico de outro Desenvolvedor → acesso impedido | atendido | `apps/api/src/modules/credits/saldo.service.ts:21-30` (404 quando `CreditBalance` não existe para o `developerId` autenticado); `apps/api/src/modules/credits/movimentacoes.service.ts:21-29` (lista vazia `[]` quando não há `CreditMovement` para o `developerId` autenticado) |
| Isolamento por `developerId` do JWT, não por parâmetro de requisição | atendido | `saldo.controller.ts` / `movimentacoes.controller.ts` recebem `developerId` via `@CurrentUser()`; `current-user.decorator.ts:12` retorna `request.user?.userId`; `jwt.strategy.ts:27` mapeia `payload.sub ?? payload.userId` → `userId`. Nenhum parâmetro de rota/query body transporta `developerId`. |
| Apenas os 3 arquivos previstos modificados | atendido | `git status` mostra somente: `apps/api/src/modules/credits/saldo.service.ts`, `apps/api/src/modules/credits/movimentacoes.service.ts`, `apps/api/test/credits.e2e-spec.ts` |

### Resultado do teste executado

Comando: `cd apps/api && npx vitest run --config ./vitest.config.e2e.ts test/credits.e2e-spec.ts`

```
Test Files  1 passed (1)
Tests       13 passed (13)
Duration    3.90s
```

Os dois casos de CA6 passaram:
- `deve retornar 404 quando outro desenvolvedor consulta o saldo (CA6)` — token do Dev B (sem `CreditBalance`) → 404.
- `deve retornar lista vazia (sem enxergar movimentos de outro desenvolvedor) quando outro desenvolvedor consulta o histórico (CA6)` — token do Dev B → `[]`, enquanto o Dev A possui movimentações no banco.

### Apontamentos

Nenhum apontamento bloqueante. A implementação atende integralmente a CA6: o `developerId` vem exclusivamente do JWT (via `@CurrentUser()` → `JwtStrategy`), os serviços filtram `CreditBalance`/`CreditMovement` por esse ID, um desenvolvedor não enxerga dados de outro (404 no saldo, lista vazia no histórico), o teste de integração prova o comportamento, e o escopo de modificação restringe-se aos 3 arquivos previstos.

**APROVADO.** Sem apontamentos. Não foi escrito nem corrigido nada no trabalho do implementador.
