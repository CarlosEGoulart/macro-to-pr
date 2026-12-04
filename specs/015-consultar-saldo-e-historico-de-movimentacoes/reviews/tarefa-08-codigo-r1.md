# Parecer do Revisor-Código — Tarefa 8 (Rodada 1)

## Veredito: APROVADO

Não há apontamentos bloqueantes. A implementação está conforme a spec (CA1) e com `docs/architecture.md` (glossário: `CreditOrder.creditsAmount` é a quantidade de créditos; `CreditBalance.amount` e `CreditMovement.amount` devem refletir essa quantidade, não o preço em centavos do pagamento).

### O que foi verificado

**Diff examinado:** `git diff e471c193d4e6e5d2e3f4a5b6c7d8e9f0a1b2c3d4`

O arquivo modificado foi `apps/api/src/modules/payments/payments.service.ts`, nas chamadas a `upsertCreditBalance` e `createCreditMovement` dentro de `processarEmTransacao`:

- Antes: `payment.amountCents` (4990 — preço em centavos)
- Depois: `creditOrderAtualizado.creditsAmount` (100 — quantidade de créditos)

Isso faz com que `CreditBalance.amount` e `CreditMovement.amount` reflitam a quantidade de créditos comprada, e não o valor monetário em centavos.

### Teste executado

Comando: `cd apps/api && npx vitest run --config ./vitest.config.e2e.ts test/credits.e2e-spec.ts`

```
Test Files  1 passed (1)
Tests       11 passed (11)
Duration    1.50s
```

O teste `APRO / aprovado: saldo reflete os créditos do pacote somente quando o pagamento é confirmado (CA7 + CA1)` passa, confirmando que `balance!.amount === creditPackage.creditsAmount` (100).

### Apontamentos bloqueantes

**Nenhum.** A tarefa está conforme a spec e com `docs/architecture.md`. O código de produção grava corretamente a quantidade de créditos no `CreditBalance` e `CreditMovement`.

### Declaração

Sou somente-leitura; não editei nem corrigi nada no trabalho do implementador. O veredito é **APROVADO** com base na análise estática do diff e na execução dos testes.
