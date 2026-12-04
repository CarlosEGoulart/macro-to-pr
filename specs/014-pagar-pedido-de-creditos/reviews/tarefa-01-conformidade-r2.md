## Parecer do Revisor-Conformidade — Tarefa 1 (Rodada 2)

### Veredito: APROVADO

### 1. Correções da rodada 1 — confirmadas como aplicadas

Ambos os apontamentos bloqueantes da rodada 1 foram corrigidos:

| Apontamento r1 | Antes (rodada 1) | Depois (diff atual) | Status |
|---|---|---|---|
| `creditOrderId` sem `@unique` (inconformidade com `architecture.md`, que declara `CreditOrder 1 — 0..1 Payment`) | `creditOrderId String @db.Uuid` (sem `@unique`); migration sem índice único | `creditOrderId String @unique @db.Uuid` (**schema.prisma**, linha 203) + `CREATE UNIQUE INDEX "Payment_creditOrderId_key" ON "Payment"("creditOrderId")` (**migration**) | ✅ Corrigido |
| `gateway` como `String` livre (não enum) | `gateway` era `String`; migration sem enum `Gateway` | `gateway Gateway` com `enum Gateway { MercadoPago }` (**schema.prisma**) + `CREATE TYPE "Gateway" AS ENUM ('MercadoPago')` + coluna `"gateway" "Gateway" NOT NULL` (**migration**) | ✅ Corrigido |

Evidência de alinhamento com a arquitetura: `docs/architecture.md`, linha 165 — `CreditOrder 1 — 0..1 Payment (… no máximo um Pagamento por Pedido)`; linha 136 — `creditOrderId (UK e FK → CreditOrder...)`. O schema agora reflete exatamente isso (1:0..1 via `@unique`).

### 2. Avaliação contra CA1–CA7 (suporte de dados — passo técnico da Tarefa 1)

O modelo implementado dá suporte a todos os critérios:

| Critério | O que o modelo precisa | Implementado? | Evidência do diff |
|---|---|---|---|
| CA1 (pago → crédito ao saldo) | `Payment.status = Confirmed`, `confirmedAt`, `CreditOrder.status = Paid` | Sim | `PaymentStatus.Confirmed`, `confirmedAt DateTime?` no `Payment`; `CreditOrderStatus.Paid` já existente (linha 165 do schema anterior) |
| CA2 (ainda não confirmado → aguardando) | `CreditOrder` permanece `AwaitingPayment` sem confirmação | Sim | `status @default(AwaitingPayment)` no `CreditOrder`; sem auto-transição no schema |
| CA3 (sessão expirada → reautenticar) | Concerne auth, não schema | N/A a esta tarefa | — |
| CA4 (assinatura inválida → nada muda) | Marcar confirmações não confiáveis | Sim | `signatureVerified Boolean` no `Payment` |
| CA5 (não aprovado → `Não pago`, sem crédito) | `Payment.status = NotApproved`, `CreditOrder.NotPaid` | Sim | `PaymentStatus.NotApproved`; `CreditOrderStatus.NotPaid` já existente |
| CA6 (idempotência via `gatewayPaymentId`) | `gatewayPaymentId` único | Sim | `gatewayPaymentId String @unique` (schema) + `CREATE UNIQUE INDEX Payment_gatewayPaymentId_key` (migration) |
| CA7 (saldo reflete compra) | Transição confiável para `Confirmed` disponível para o fluxo de saldo | Sim | `Payment.confirmedAt` + status `Confirmed` disponíveis |

Requisito de entrega ("pedido e pagamento são entidades separadas, e o identificador do gateway está guardado"): `Payment` é entidade separada de `CreditOrder` (1:0..1), `gatewayPaymentId` guarda o identificador do gateway, e `external_reference` na `CreditOrder` é a ponte com o gateway. ✅

### 3. Resultado dos testes

Comando: `cd apps/api && npx vitest run test/prisma-schema-migration.spec.ts`

```
Test Files  1 failed (1)
Tests       8 failed | 1 passed (9)
```

- **1 passou**: `prisma validate` — o schema é sintaticamente válido.
- **8 falharam**: todas por `connect ECONNREFUSED` (Postgres não disponível em `localhost:5432` no ambiente). São falhas de **infraestrutura/ambiente**, não de implementação — o teste pressupõe um Postgres provisionado externamente com a migration aplicada (já flaggado na rodada 1 como sugestão não-bloqueante #3). Não invalida a conformidade do schema/migration.

### 4. Apontamentos bloqueantes

**Nenhum.** As correções da rodada 1 foram integralmente aplicadas, o schema valida, a migration espelha o schema (enums, tabela, índices únicos, FK, alter table), o suporte de dados cobre CA1–CA7, e a relação agora está alinhada com `docs/architecture.md` (1:0..1 via `@unique` em `creditOrderId`).

**APROVADO.** Sem apontamentos bloqueantes. Não há código a corrigir.
