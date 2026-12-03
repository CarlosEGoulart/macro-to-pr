# Parecer de Conformidade — Tarefa 4 (Rodada 1)

**Veredito:** APONTAMENTOS (bloqueante)

## Critérios verificados

| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA1 — pagamento aprovado → `Paid` + créditos ao Saldo | não atendido (parcial — bloqueante) | `apps/api/src/modules/payments/payments.service.ts` (`processarEmTransacao`) e `apps/api/prisma/schema.prisma:163-218` |
| CA4 — assinatura inválida → `401`, nada muda | atendido | `payments.service.ts` (`verificarAssinatura`); `test/payments.e2e-spec.ts` (teste CA4) |
| CA6 — mesma notificação duas vezes → sem duplicação | atendido | `payments.service.ts` (idempotência por `gatewayPaymentId`); `test/payments.e2e-spec.ts` (teste CA6) |

## Apontamentos

1. **Créditos não são adicionados ao Saldo — CA1 não está plenamente satisfeito (bloqueante)** — `apps/api/prisma/schema.prisma:163-218`
   Critério violado: spec.md, CA1 ("a quantidade correspondente de créditos é adicionada ao meu Saldo").
   Evidência: o schema Prisma não contém os modelos `CreditBalance` nem `CreditMovement` (apenas `CreditPackage`, `CreditOrder`, `Payment`). O método `processarEmTransacao` apenas marca o `Payment` como `Confirmed` e o `CreditOrder` como `Paid`, sem lançar nenhum crédito a um saldo. O teste automatizado de CA1 só verifica `order.status === 'Paid'` e não confere qualquer movimento de saldo. Como as tabelas de saldo não existem, CA1 (e consequentemente CA7) não podem ser satisfeitos nesta tarefa.
