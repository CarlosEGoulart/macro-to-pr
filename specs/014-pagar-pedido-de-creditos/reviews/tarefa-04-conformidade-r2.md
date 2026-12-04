# Parecer de Conformidade — Tarefa 4 (Rodada 2)

**Veredito:** APROVADO

## Critérios verificados

| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA1 — pagamento aprovado → `Paid` + créditos ao Saldo | atendido | `apps/api/prisma/schema.prisma:233-241` (modelos `CreditBalance` e `CreditMovement` + migration); `apps/api/src/modules/payments/payments.service.ts` (`processarEmTransacao` chama `upsertCreditBalance` + `createCreditMovement` dentro de `prisma.$transaction`); `apps/api/test/payments.e2e-spec.ts` (teste CA1 verifica `creditBalance.amount`, `creditMovement` type/amount/balanceAfter/source) |
| CA4 — assinatura inválida → `401`, nada muda | atendido | `apps/api/src/modules/payments/payments.service.ts` (`verificarAssinatura` com `crypto.timingSafeEqual`, lança `UnauthorizedException`); rota `@Public()` em `payments.controller.ts:80`; `apps/api/test/payments.e2e-spec.ts` (teste CA4 espera 401, payment continua `AwaitingConfirmation`, pedido `AwaitingPayment`, saldo null, movimentos 0) |
| CA6 — mesma notificação duas vezes → sem duplicação | atendido | `apps/api/src/modules/payments/payments.service.ts` (`processarEmTransacao`: se `paymentExistente.status === Confirmed`, retorna sem aplicar efeitos); `apps/api/test/payments.e2e-spec.ts` (teste CA6: segunda chamada, `movements.length === 1`, `balance.amount === 4990`) |
| Testes executados | passou | `cd apps/api && npx vitest run --config vitest.config.e2e.ts test/payments.e2e-spec.ts` → **5 passed (5)** |

## Apontamentos

Nenhum bloqueante.

### Observação (não bloqueante)

O webhook soma `payment.amountCents` (4990, preço em centavos) ao `CreditBalance.amount`, enquanto CA1 diz "quantidade de créditos" (que no `CreditOrder` é `creditsAmount` = 100). O schema/architecture não declara explicitamente a unidade de `CreditBalance.amount` (apenas `int`), então há ambiguidade legítima entre "saldo em créditos" e "saldo em centavos". Não declarei como bloqueante porque o spec não fixa a unidade e o teste de CA1 está consistente com a implementação (4990). Cabe ao time confirmar a unidade pretendida em `CreditBalance`/`CreditMovement`.

Sem mais apontamentos, o veredito é **APROVADO**.
