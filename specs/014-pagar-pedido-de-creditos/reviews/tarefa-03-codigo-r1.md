# Parecer de Revisão de Código — Tarefa 3 (Issue #14) (Rodada 1)

**Subagente:** revisor-código (somente leitura — aponta, não corrige)
**Veredito:** **APROVADO** (sem apontamentos bloqueantes)

---

## 1. O que foi examinado

Diff contra `0882d2d` focado nos arquivos da Tarefa 3:

| Arquivo | Situação |
|---|---|
| `apps/api/src/modules/payments/payments.controller.ts` | Alterado — rota `POST /credit-orders/:id/pagamento` |
| `apps/api/src/modules/payments/payments.service.ts` | Novo — `cobrar()` |
| `apps/api/src/modules/payments/payments.repository.ts` | Novo — `createPayment`, `findCreditOrderByIdAndDeveloper`, etc. |
| `apps/api/src/modules/payments/gateway.service.ts` | Novo — `GatewayService.cobrar()` (dublável) |
| `apps/api/src/modules/payments/payments.module.ts` | Alterado — providers + `PrismaModule` |
| `apps/api/src/modules/payments/dto/cobrar-pagamento.dto.ts` | Novo — DTO de entrada |
| `apps/api/src/modules/payments/dto/pagamento-criado.response.dto.ts` | Novo — DTO de resposta |
| `apps/api/test/credits.e2e-spec.ts` | Alterado — 3 casos de pagamento + isolamento |
| `apps/api/src/generated/prisma/*` | Gerado (`Payment`, `CreditOrder.external_reference`) — decorrência da Tarefa 1 |

## 2. Conformidade com `docs/architecture.md`

| ID | Exigência | Avaliação | Evidência |
|---|---|---|---|
| **ID6** | Separação estrita Controller → Service → Repository + Prisma | **Conforme** | Controller só delega ao Service; Service só usa Repository; Repository usa `PrismaService`. Controller não toca Prisma. |
| **ID7** | DTOs + ValidationPipe global (`whitelist`, `forbidNonWhitelisted`, `transform`) | **Conforme** | `AppModule` registra `APP_PIPE` global com essas opções (linhas 77-83 de `app.module.ts`). `CobrarPagamentoDto` usa `class-validator` (`@IsString`, `@IsNotEmpty`) e **não expõe** `transaction_amount`. |
| **ID8** | Prisma encapsulado em repositórios; service não acessa Prisma direto | **Conforme** | `PaymentsRepository` encapsula todas as queries Prisma. |
| **ID9** | JWT + `JwtAuthGuard`; somente dono do pedido | **Conforme** | `JwtAuthGuard` é `APP_GUARD` global (e também aplicado em classe no controller). `@CurrentUser()` devolve `userId` (string) usado como `developerId`. Isolamento via `findCreditOrderByIdAndDeveloper(creditOrderId, developerId)`. |
| **ID10** | Interceptor de resposta + filtro de exceção globais | **Conforme** | `APP_INTERCEPTOR` (`TransformInterceptor`) e `APP_FILTER` (`AllExceptionsFilter`) registrados globalmente. O teste acessa `response.body.data.*`, consistente com o envelope `{data, ...}`. |

## 3. Conformidade com os requisitos da Tarefa 3 / spec

| Requisito da Tarefa | Avaliação | Evidência |
|---|---|---|
| Valor do pedido calculado no servidor (nunca do navegador) | **Conforme** | DTO não tem `transaction_amount`; `PaymentsService.cobrar` usa `creditOrder.priceCents` do banco; teste confirma `amountCents === 4990` mesmo sem enviar valor no corpo. |
| Chave de idempotência na cobrança | **Conforme** | `payment.id` é passado como 2º argumento (`idempotencyKey`) de `gatewayService.cobrar`; teste afirma que foi chamado com `idempotencyKey === payment.id`. |
| `external_reference` com o id do pedido | **Conforme** | `external_reference: creditOrder.id`; teste afirma `chamada.external_reference === orderId`. |
| Servidor recebe apenas `token`, `payment_method_id`, `identificação` | **Conforme** | `CobrarPagamentoDto` possui exatamente esses três campos. |
| Rota exige login | **Conforme** | `JwtAuthGuard` global + classe; teste sem token → 401. |
| Somente o dono do pedido paga (isolamento) | **Conforme** | `findCreditOrderByIdAndDeveloper` filtra por `developerId`; teste com token de outro desenvolvedor → 404. |
| 201 com `Payment` criado e `gatewayPaymentId` preenchido | **Conforme** | Teste espera 201, `gatewayPaymentId === 'gateway-payment-123'`, e confirma no banco. |

## 4. Resultado dos testes

Comando executado: `cd apps/api && npx vitest run --config ./vitest.config.e2e.ts test/credits.e2e-spec.ts`

```
Test Files  1 passed (1)
Tests       8 passed (8)
Duration    1.87s
```

Os 3 casos novos da Tarefa 3 passaram (GREEN):
1. `deve devolver 201, criar Payment com gatewayPaymentId preenchido e usar transaction_amount do banco (não do corpo)`
2. `deve devolver 404 quando outro desenvolvedor tenta pagar o Pedido (isolamento)`
3. `deve devolver 401 quando POST /credit-orders/:id/pagamento é chamado sem token`

O teste foi escrito primeiro (RED prévio, conforme `plan.md` — "Falha antes do endpoint existir") e agora está verde. O dublê de `GatewayService` é injetado via `overrideProvider(GatewayService).useValue(gatewayMock)`, sem chamar o Mercado Pago real.

## 5. Apontamentos bloqueantes

**Nenhum.** A implementação está conforme a arquitetura (`docs/architecture.md`) e atende aos requisitos da Tarefa 3 e aos critérios ligados a esta tarefa (isolamento, valor do servidor, idempotência de cobrança, external_reference, login obrigatório, dono do pedido).

## 6. Sugestões opcionais (não bloqueiam — não entram na triagem)

1. **`gatewayPaymentId` temporário com `@@unique`.** `createPayment` grava `gatewayPaymentId: \`pending-${creditOrderId}\`` antes da resposta do gateway, e o campo é único no banco (`@@unique`). Um retry da cobrança do mesmo pedido falharia com violação de unicidade (Prisma P2002) antes mesmo de chamar o gateway. Sugerir permitir `gatewayPaymentId` nullable no banco ou gerar um valor temporário não único, preenchendo o real apenas após o gateway responder. (Relacionado ao tema idempotência — o campo é UK justamente para isso.)
2. **Cast `gatewayResultado.status as PaymentStatus`.** O status bruto (string) do gateway é castado diretamente para o enum do banco. Sugerir mapear explicitamente os status do gateway para `PaymentStatus` (com fallback tratado), em vez de cast direto, para não mascarar status inesperados.
3. **`GatewayService.buscarPagamento(id)`.** O `plan.md` prevê esse método (necessário para a Tarefa 4/webhook). Ainda não implementado — não bloqueia a Tarefa 3, fica pendente para a Tarefa 4.
4. (Cosmético) O campo DTO se chama `identificação` (com `ã`), alinhado à spec/front. Funciona, mas é incomum em código; manter apenas se o front esperar exatamente essa chave.

---

Parecer pronto para registro em `specs/014-pagar-pedido-de-creditos/reviews/tarefa-03-codigo-r1.md` (conforme `.agents/rules/utf-rules.md`, seção 7). Não editei nenhum arquivo do implementador.
