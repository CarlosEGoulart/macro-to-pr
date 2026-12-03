# Parecer de Conformidade — Tarefa 3 (Rodada 1)

**Veredito:** APROVADO

## Critérios verificados

| Critério (da spec/tarefa) | Situação | Onde |
| --- | --- | --- |
| Valor do pedido calculado no servidor (transaction_amount do banco, nunca do corpo/navegador) | atendido | `payments.service.ts:62` (`transaction_amount: creditOrder.priceCents`); `CobrarPagamentoDto` não tem campo de valor |
| Chave de idempotência na cobrança (id do Payment como chave) | atendido | `payments.service.ts:75` (2º argumento de `gatewayService.cobrar` = `payment.id`); test verifica `idempotencyKey === body.data.id` |
| external_reference com o id do Pedido na cobrança | atendido | `payments.service.ts:73` (`external_reference: creditOrder.id`); test verifica `chamada.external_reference === orderId` |
| Servidor recebe apenas `token`, `payment_method_id`, `identificação` do navegador | atendido | `cobrar-pagamento.dto.ts:25-35` (apenas esses 3 campos, sem valor) |
| Rota exige login (JWT) | atendido | `payments.controller.ts:20-21` (`@ApiBearerAuth()` + `@UseGuards(JwtAuthGuard)`); test sem token espera 401 |
| Só aceita o dono do Pedido (isolamento) | atendido | `payments.service.ts:37-46` (`findCreditOrderByIdAndDeveloper`); test com outro desenvolvedor espera 404 |
| POST cria Payment com `gatewayPaymentId` preenchido, responde 201 | atendido | `payments.controller.ts:44-74` (`@HttpCode(CREATED)`, devolve `gatewayPaymentId`); test espera 201 e `gatewayPaymentId === 'gateway-payment-123'` |
| Teste confirma `transaction_amount` veio do banco (não do corpo) | atendido | `credits.e2e-spec.ts` — envia corpo sem `transaction_amount`, espera `amountCents === 4990` (priceCents do banco) |
| Teste de isolamento com token de outro desenvolvedor (403/404) | atendido | `credits.e2e-spec.ts` — outro token recebe 404 |

## Apontamentos

Nenhum. Não há apontamentos bloqueantes.

## Evidência dos testes

```
Test Files  1 passed (1)
Tests  8 passed (8)
```

O comando `git diff 0882d2d764af1eebe4aa632fb7878ce0a5c3677b` mostra todos os arquivos previstos no plano da Tarefa 3 implementados: `payments.controller.ts` (nova rota `POST /credit-orders/:id/pagamento`), `payments.service.ts` (método `cobrar`), `payments.repository.ts` (método `createPayment` + isolamento por `developerId`), `GatewayService` (dublável via `overrideProvider`), DTOs de entrada e resposta, e os casos de cobrança/isolamento em `credits.e2e-spec.ts`.

A implementação atende integralmente ao requisito central da tarefa: o valor nunca chega do navegador (vem de `creditOrder.priceCents`), a cobrança leva a chave de idempotência e o `external_reference` com o id do pedido, a rota está protegida por JWT e impõe isolamento de dono do pedido. O `GatewayService.cobrar` tem a assinatura que recebe a chave de idempotência (a chamada HTTP real ao Mercado Pago está marcada como `TODO #14`, mas o mecanismo de passagem da chave e sua verificação em teste estão presentes).

Sem apontamentos, o veredito é **APROVADO**.
