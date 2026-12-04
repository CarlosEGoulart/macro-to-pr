## Parecer do Revisor-Conformidade — Tarefa 1

**Veredito: APROVADO**

### 1. Diff examinado
Três arquivos novos/alterados, todos previstos na tarefa:
- `apps/api/prisma/schema.prisma` (modelo `Payment`, campo `external_reference` e relação `payments` em `CreditOrder`, enum `PaymentStatus`)
- `apps/api/prisma/migrations/20261202000000_add_payment_and_external_reference/migration.sql`
- `apps/api/test/prisma-schema-migration.spec.ts` (6 testes)

### 2. Resultado dos testes
`cd apps/api && npx vitest run test/prisma-schema-migration.spec.ts` → **6 passed (6)**, 1 arquivo. O schema valida com `prisma validate`, e o banco de teste contém a tabela `Payment`, o índice único `Payment_gatewayPaymentId_key`, a FK de `creditOrderId`, a coluna `external_reference` em `CreditOrder` e o enum `PaymentStatus`.

### 3. Avaliação contra CA1–CA7 (suporte de dados — passo técnico da Tarefa 1)

| Critério | O que o modelo precisa | Implementado? | Evidência |
|---|---|---|---|
| CA1 (pago → crédito ao saldo) | `Payment.status = Confirmed`, `confirmedAt`, `CreditOrder.status = Paid` | Sim | schema.prisma `Payment.status PaymentStatus` + `confirmedAt DateTime?`; `CreditOrderStatus.Paid` (linha 165) |
| CA2 (ainda não confirmado → aguardando) | `CreditOrder` permanece `AwaitingPayment` sem confirmação | Sim | `status @default(AwaitingPayment)` (linha 192), sem auto-transição no schema |
| CA3 (sessão expirada → reautenticar) | Concerne auth, não schema | N/A a esta tarefa | — |
| CA4 (assinatura inválida → nada muda) | `signatureVerified` para marcar confirmações não confiáveis | Sim | `signatureVerified Boolean` no `Payment` |
| CA5 (não aprovado → `Não pago`, sem crédito) | `Payment.status = NotApproved`, `CreditOrder.NotPaid` | Sim | `PaymentStatus.NotApproved`; `CreditOrderStatus.NotPaid` (linha 166) |
| CA6 (idempotência via `gatewayPaymentId`) | `gatewayPaymentId` único | Sim | `gatewayPaymentId String @unique` (schema) + `CREATE UNIQUE INDEX Payment_gatewayPaymentId_key` (migration) |
| CA7 (saldo reflete compra) | Transição confiável para `Confirmed` dispara saldo (outro módulo) | Sim (suporte de dados) | `Payment.confirmedAt` + status `Confirmed` disponíveis para o fluxo da Tarefa 4/7 |

### 4. Conformidade com o plano técnico (decisões de schema/migration)
- `Payment`: id uuid PK, `creditOrderId` FK → `CreditOrder`, `gatewayPaymentId` único, `amountCents`, `status` enum (`AwaitingConfirmation\|Confirmed\|NotApproved`), `payload` Json, `signatureVerified` Boolean, `createdAt`, `confirmedAt?` — todos presentes.
- `CreditOrder`: `external_reference` + relação `payments Payment[]` (1-N) — presentes.
- Migration SQL: cria enum `PaymentStatus`, tabela `Payment`, índice único e FK — coerente com o schema.

### 5. Observação não bloqueante
O plano técnico descrevia `gateway` como enum (`"MercadoPago"`); a implementação usa `String` (`TEXT NOT NULL`) tanto no schema quanto na migration. Não é critério de aceite (CA1–CA7) e não impede a Tarefa 2; citado apenas como desvio do plano de decisões, sem impacto na conformidade desta tarefa.

Não há apontamentos bloqueantes. A implementação de dados dá suporte a todos os critérios CA1–CA7 e os testes passam. **APROVADO.**
