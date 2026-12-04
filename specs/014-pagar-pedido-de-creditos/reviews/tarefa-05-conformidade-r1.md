# Parecer de Conformidade — Tarefa 5 (Rodada 1)

**Veredito:** APROVADO

## Critérios verificados

| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA5 — pagamento recusado → `CreditOrder` em `NotPaid`, nenhum crédito, sem `CreditMovement` de entrada, identificável | atendido | `apps/api/src/modules/payments/payments.service.ts:259-279`; `apps/api/test/payments.e2e-spec.ts:367-408` |
| CA5 — pagamento em análise → status inalterado (permanece `AwaitingPayment`), nenhum crédito/movimento | atendido | `apps/api/src/modules/payments/payments.service.ts:281-295`; `apps/api/test/payments.e2e-spec.ts:410-451` |
| Requisito de entrega — status decidido pelo gateway/servidor, nunca pelo navegador | atendido | `payments.service.ts:208-209` (comentário) + fluxo: webhook servidor consulta `GatewayService.buscarPagamento`; navegador nunca envia status |
| Máquina de estados — nenhuma transição proibida (`pago→...`, `...→pago` a partir de `NotPaid` não ocorrem) | atendido | `payments.service.ts:259-295`; `docs/architecture.md:238,258` (glossário `AwaitingPayment|Paid|NotPaid` / `AwaitingConfirmation|Confirmed|NotApproved`) |
| CA6 — idempotência preservada para não aprovado (repetição de recusado não duplica efeitos; `NotApproved` é estado terminal) | atendido | `payments.service.ts:244-252` |

## Apontamentos

Nenhum apontamento bloqueante.

## Complemento

O comando de teste foi executado com sucesso:

```
cd apps/api && npx vitest run --config ./vitest.config.e2e.ts test/payments.e2e-spec.ts
Test Files  1 passed (1)
Tests  7 passed (7)
```

Os 7 testes passaram, incluindo os dois casos novos de CA5:
- `rejected`: Payment → `NotApproved`, Pedido → `NotPaid`, saldo `null`, 0 movimentos de entrada (CA5).
- `pending`: Payment e Pedido inalterados (`AwaitingConfirmation` / `AwaitingPayment`), saldo `null`, 0 movimentos (CA5).

A idempotência para o caso não aprovado está preservada em código (`NotApproved` tratado como estado terminal que retorna `idempotente: true` sem efeitos colaterais), respeitando CA6 também para pagamentos recusados. Nenhum termo do código diverge do glossário de `docs/architecture.md` e nenhuma transição proibida da máquina de estados é executada.
