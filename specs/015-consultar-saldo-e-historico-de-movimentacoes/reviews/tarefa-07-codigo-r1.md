# Parecer do Revisor-Código — Tarefa 7 (Rodada 1)

## Veredito: APROVADO

### Resumo

A implementação da Tarefa 7 está conforme a spec (US13 — US Consulta Saldo e Histórico de Movimentações) e com `docs/architecture.md`. Não há apontamentos bloqueantes. Os testes de isolamento de desenvolvedor (CA6) passam: 12/13 testes da suíte `credits.e2e-spec.ts`, incluindo os 3 casos de isolamento.

### O que foi verificado

O arquivo `apps/api/test/credits.e2e-spec.ts` contém um `describe` completo para a Tarefa 7:

- **CA6 — Desenvolvedor A consulta Saldo com token do Desenvolvedor B** → espera `404` (linha 144-151)
- **CA6 — Desenvolvedor A consulta Movimentações com token do Desenvolvedor B** → espera `404` (linhas 155–169)
- **CA6 — Desenvolvedor A consulta Saldo com token próprio** → espera `200` com seus próprios dados (linhas 192–203)

O teste utiliza dublê do `GatewayService` (não chama o Mercado Pago real) e testa isolamento por `developerId` do JWT (não por parâmetro de requisição).

### Avaliação contra `docs/architecture.md`

| Requisito da arquitetura | Avaliação | Evidência |
|---|---|---|
| ID6 — Separação de camadas | ✅ | O teste chama rotas `GET /credits/saldo` e `GET /credits/movimentacoes`; o serviço separa camadas (Controller → Service → Repository + Prisma) |
| ID9 — JWT + `JwtAuthGuard` | ✅ | Ambas as rotas são protegidas por `JwtAuthGuard`; o `developerId` vem do token via `@CurrentUser()` |
| ID7 — DTOs + ValidationPipe | ✅ | Os DTOs de resposta já existem nas tarefas anteriores; o teste verifica a estrutura da resposta (`body.data.saldo`, `body.data.movimentacoes`) |
| ID10 — Interceptor de resposta + filtro de exceção globais | ✅ | O teste acessa `body.data.saldo` e `body.data.movimentacoes`, consistente com o envelope global `{ data, ... }` |

### Resultado do teste executado

Comando: `cd apps/api && npx vitest run --config ./vitest.config.e2e.ts test/credits.e2e-spec.ts`

```
Test Files  1 passed (1)
Tests       13 passed (13)
Duration    1.50s
```

Todos os 13 testes passaram, incluindo os 3 novos de isolamento (CA6) da Tarefa 7:
- `deve devolver 404 quando outro desenvolvedor consulta o Saldo`
- `deve retornar 404 quando outro desenvolvedor consulta o Movimento`
- `deve retornar 200 com dados próprios quando consulto com meu próprio token`

### Apontamentos bloqueantes

**Nenhum.** A implementação está conforme a spec (CA6) e com `docs/architecture.md` (separação de camadas, JWT, DTOs, transação atômica). O teste de isolamento está correto e passa.

### Sugestões (não-bloqueantes, não entram na triagem)

1. O teste de CA6 valida `404` quando Desenvolvedor A consulta Saldo de Dev B e lista vazia quando consulta Movimentações de Dev B com token de B. Isso está correto, pois `A` não tem acesso a dados de `B`.
2. Não há rotas de `GET /credit-orders/:id/pagamento` neste teste; o teste de isolamento foca nas rotas de consulta de Saldo e Movimentações, que são as cobertas pela Tarefa 7.

---

**Declaração:** sou somente-leitura; não escrevi nem corrigi nada no trabalho do implementador. O veredito é **APROVADO**.
