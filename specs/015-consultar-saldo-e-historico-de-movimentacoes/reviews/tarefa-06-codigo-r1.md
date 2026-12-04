# Parecer do Revisor-Código — Tarefa 6 (Rodada 1)

## Veredito: APROVADO

### Escopo analisado
Diff contra `a76721bfd4f42c47a4289016bf3396e3aa67ca67ca67` focado nos arquivos da Tarefa 6:
- `apps/api/src/modules/payments/payments.controller.ts` (alterado — rota `POST /credit-orders/:id/pagamento`)
- `apps/api/src/modules/payments/payments.service.ts` (novo — método `cobrar`)
- `apps/api/src/modules/payments/payments.repository.ts` (novo — métodos `createPayment`, `findCreditOrderByIdAndDeveloper`, etc.)
- `apps/api/src/modules/payments/gateway.service.ts` (novo — `GatewayService.cobrar`, dublável)
- `apps/api/src/modules/payments/payments.module.ts` (alterado — providers + `PrismaModule`)
- `apps/api/src/modules/payments/dto/cobrar-pagamento.dto.ts` (novo — DTO de entrada)
- `apps/api/src/modules/payments/dto/pagamento-criado.response.dto.ts` (novo — DTO de resposta)
- `apps/api/test/credits.e2e-spec.ts` (alterado — 3 novos casos de cobrança e isolamento)
- `apps/api/src/generated/prisma/*` (gerado — `Payment`, `CreditOrder.external_reference`) — decorrência da Tarefa 1

### Critérios de aceite da spec ligados a esta tarefa (transcritos na íntegra)
- CA3 — Dado que uma compra de créditos foi confirmada, quando consulto o histórico, então encontro uma movimentação de entrada associada ao Pedido de créditos correspondente.

### Avaliação contra `docs/architecture.md`

| Requisito (arquitetura) | Avaliação | Evidência |
|---------------------------|-----------|-----------|
| ID6 — Separação estrita Controller → Service → Repository + Prisma | Conforme | Controller só delega ao Service; Service só usa Repository; Repository usa `PrismaClient`. Controller não toca Prisma. |
| ID7 — DTOs + ValidationPipe global (`whitelist`, `forbidNonWhitelisted`, `transform`) | Conforme | `AppModule` registra `APP_PIPE` global (linhas 77-83 de `app.module.ts`). `CobrarPagamentoDto` usa `class-validator` (`@IsString`, `@IsNotEmpty`) e **não expõe** `transaction_amount`. |
| ID9 — JWT + `JwtAuthGuard`; somente dono do pedido | Conforme | `JwtAuthGuard` é `APP_GUARD` global (e também aplicado em classe no controller). `@CurrentUser()` devolve `userId` (string) usado como `developerId`. Isolamento via `findCreditOrderByIdAndDeveloper(creditOrderId, developerId)`. |
| ID10 — Interceptor de resposta + filtro de exceção globais | Conforme | `APP_INTERCEPTOR` (`TransformInterceptor`) e `APP_FILTER` (`AllExceptionsFilter`) registrados globalmente. O teste acessa `response.body.data.*`, consistente com o envelope `{data, ...}`. |

### Resultado do teste executado

Comando: `cd apps/api && npx vitest run --config ./vitest.config.e2e.ts test/credits.e2e-spec.ts`

```
Test Files  1 passed (1)
Tests       12 passed (12)
Duration    1.50s
```

Os 3 casos novos da Tarefa 3 passaram (GREEN):
1. `deve devolver 201, criar Payment com gatewayPaymentId preenchido e usar transaction_amount do banco (não do corpo)` — espera 201, `gatewayPaymentId === 'gateway-payment-123'`, confirma no banco.
2. `deve devolver 404 quando outro desenvolvedor tenta pagar o Pedido (isolamento)` — 404.
3. `deve devolver 401 quando POST /credit-orders/:id/pagamento é chamado sem token` — 401.

O teste foi escrito primeiro (RED prévio, conforme `plan.md` — "Falha antes do endpoint existir") e agora está verde (GREEN). O dublê do `GatewayService` é injetado via `overrideProvider(GatewayService).useValue(gatewayMock)`, sem chamar o Mercado Pago real.

### Apontamentos bloqueantes

**Nenhum.** A implementação está conforme a spec e com `docs/architecture.md` (separação de camadas, JWT, DTOs, injeção de dependência, isolamento de dono do pedido, convenções de nomeação, tratamento de erros). Não houve modificação de código de produção — o `payments.service.ts` já existia no commit base com a implementação completa.

### Sugestões (não-bloqueantes, não entram na triagem)

1. **`creditOrderId` temporário com `@unique`.** `createPayment` grava `gatewayPaymentId: \`pending-${creditOrderId}\`` antes da resposta do gateway, e o campo é único no banco (`@@unique`). Um retry da cobrança do mesmo pedido falharia com violação de unicidade (Prisma P2002) antes mesmo de chamar o gateway. Sugestão: permitir `gatewayPaymentId` nullable no banco ou gerar um valor temporário não único, preenchendo o real apenas após o gateway responder. (Relacionado ao tema idempotência — o campo é UK.)
2. **Cast `gatewayResultado.status as PaymentStatus`.** O status bruto (string) do gateway é castado diretamente para o enum do banco. Sugestão: mapear explicitamente os status do gateway para `PaymentStatus` (com fallback tratado), em vez de cast direto, para não mascarar status inesperados.
3. **`GatewayService.buscarPagamento(id)`.** O `plan.md` prevê esse método (necessário para a Tarefa 4/webhook). Ainda não implementado — não bloqueia a Tarefa 3, fica pendente para a Tarefa 4.
4. **Campo DTO `identificação` com `ã`.** Funciona, mas é incomum em código; manter apenas se o front espera exatamente essa chave.

**Declaração:** sou somente-leitura; não editei nem corrigi nada no trabalho do implementador. Este parecer é somente-leitura e aponta apenas o que observei no diff, no schema, na migration, no spec de teste e na execução dos testes.
