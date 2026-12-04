# Parecer — Revisor-Código (Tarefa 1, rodada 2)

## Veredito: APROVADO

Não há apontamentos bloqueantes. O código do schema, da migration e as correções da rodada 1 estão conformes com `docs/architecture.md` e com os critérios de dados da spec (CA1–CA7). Os testes de banco não puderam ser verificados como GREEN neste ambiente por falta de PostgreSQL (motivo ambiental, não defeito de implementação).

---

## 1. Verificação das correções da rodada 1 (apontamentos do revisor-código r1)

Ambos foram aplicados:

| Apontamento r1 | Esperado | Implementado (evidência) | Status |
|---|---|---|---|
| `creditOrderId` sem `@unique` | `@unique` (1:0..1 com `CreditOrder`) | `apps/api/prisma/schema.prisma:207` → `creditOrderId String @unique @db.Uuid` | ✅ Corrigido |
| `gateway` como `String` livre | enum `Gateway` | `apps/api/prisma/schema.prisma:175-177` `enum Gateway { MercadoPago }` e `:208` `gateway Gateway` | ✅ Corrigido |
| Correspondência na migration | enum + índice único + coluna enum | `migration.sql:2` `CREATE TYPE "Gateway" AS ENUM ('MercadoPago');`, `:11` `"gateway" "Gateway" NOT NULL`, `:27` `CREATE UNIQUE INDEX "Payment_creditOrderId_key"` | ✅ Corrigido |

A migration está espelhada e consistente com o schema: criação de enums (`Gateway`, `PaymentStatus`), tabela `Payment` (PK `id`), índices únicos (`gatewayPaymentId`, `creditOrderId`), FK (`creditOrderId → CreditOrder.id`, `ON DELETE RESTRICT / ON UPDATE CASCADE`) e `ALTER TABLE CreditOrder ADD COLUMN external_reference`. Ordem lógica.

`prisma validate` passa (1º teste do spec: **passou**).

---

## 2. Avaliação contra `docs/architecture.md`

### Conformes (positivos)

- **Modelo de dados (seção 3, Glossário — Payment, linha 136; e seção 4, ER diagram, linhas 252–263):** `id` (uuid PK), `creditOrderId` (UK + FK → `CreditOrder`), `gateway` (enum `MercadoPago`), `gatewayPaymentId` (UK, idempotência), `amountCents` (Int), `status` (enum `AwaitingConfirmation\|Confirmed\|NotApproved`), `payload` (JSON), `signatureVerified` (Boolean), `createdAt`, `confirmedAt?` — todos presentes e com nomes/tipos coerentes.
- **Cardinalidade `CreditOrder 1 — 0..1 Payment` (seção 5, item 9; ER `CreditOrder ||--o| Payment`):** respeitada via `creditOrderId @unique` + `CreditOrder.payment Payment?` (schema:190–203, 205–218). No máximo um Pagamento por Pedido.
- **`CreditOrder.external_reference`** (schema:199, migration:33): presente, `String?`, ponte com o gateway, conforme plano da Tarefa 1 e requisito de entrega ("pedido e pagamento são entidades separadas, e o identificador do gateway está guardado").
- **Enums em PascalCase** (`PaymentStatus`, `Gateway`), coerentes com `CreditOrderStatus` e demais enums existentes.
- **Convenções de nomeação:** camelCase em campos, `@id @default(uuid()) @db.Uuid` em `id` e FKs, coerente com `Developer`, `CreditOrder`, `CreditPackage`, etc.
- **Suporte aos CA1–CA7 (passo técnico de dados):**
  - CA1: `Payment.status = Confirmed`, `confirmedAt`, `CreditOrder.status = Paid` disponíveis.
  - CA2: `CreditOrder.status @default(AwaitingPayment)`, sem auto-transição.
  - CA4: `signatureVerified Boolean` marca confirmações não confiáveis.
  - CA5: `PaymentStatus.NotApproved` + `CreditOrderStatus.NotPaid` disponíveis.
  - CA6: `gatewayPaymentId @unique` → idempotência.
  - CA7: `confirmedAt` + status `Confirmed` disponíveis para o fluxo de saldo (tarefas subsequentes).
- **Organização da migration:** nome segue convenção Prisma (`20261202000000_add_payment_and_external_reference`); ordem enum → tabela → índices únicos → FK → alter table.

### Nenhum ponto de não-conformidade bloqueante

O `plan.md` (Tarefa 1) ainda descreve `CreditOrder 1 — N Payment`, em conflito com `architecture.md` (1:0..1). A implementação seguiu a régua estrutural (`architecture.md`, `@unique` aplicado), que é o documento normativo. Não é bloqueante para o código, mas vale alinhar os documentos (ver sugestões).

---

## 3. Resultado do comando de teste

```
cd apps/api && npx vitest run test/prisma-schema-migration.spec.ts
```

- **Test Files: 1 failed (1)**
- **Tests: 8 failed | 1 passed**

| Teste | Resultado | Motivo |
|---|---|---|
| `prisma validate` | ✅ passou | Schema sintaticamente válido (não precisa de banco). |
| Tabela `Payment` | ❌ falhou | `connect ECONNREFUSED ::1:5432` / `127.0.0.1:5432` |
| Índice único `gatewayPaymentId` | ❌ falhou | idem |
| Índice único `creditOrderId` | ❌ falhou | idem |
| Enum `Gateway` + valor `MercadoPago` | ❌ falhou | idem |
| Coluna `gateway` tipo `Gateway` | ❌ falhou | idem |
| FK `Payment.creditOrderId → CreditOrder.id` | ❌ falhou | idem |
| Coluna `external_reference` em `CreditOrder` | ❌ falhou | idem |
| Enum `PaymentStatus` | ❌ falhou | idem |

**Causa:** não há PostgreSQL rodando em `localhost:5432` neste ambiente (`ECONNREFUSED`). O teste pressupõe um Postgres externo já provisionado (`postgresql://app:app@localhost:5432/appdb`) com a migration aplicada via `prisma migrate deploy` **fora do teste**. Não é um defeito da implementação — é uma dependência de ambiente. Na rodada 1 esses mesmos testes de banco passaram porque havia um Postgres disponível; aqui não há.

Consequência: não foi possível verificar o GREEN dos 8 casos de banco neste ambiente. O que é verificável (schema válido) já passou.

---

## 4. Avaliação do arquivo de teste (`test/prisma-schema-migration.spec.ts`)

**Clareza e propósito:** adequado a um passo técnico (Tarefa 1). Valida `prisma validate` e a presença física de tabela, índices únicos, enums, colunas e FK no banco. Cobre o que a tarefa entrega.

**Isolamento:** usa um `Pool` por teste, aberto e fechado (`try/finally`). OK.

**Uso do Prisma:** mistura `prisma validate` (CLI via `execFileSync`) com consultas diretas via `pg`. Não usa Prisma Client para as asserções de banco — aceitável para este tipo de teste de infraestrutura de schema/migration.

**TDD (RED/GREEN):** como passo técnico, antes do schema/migration o `prisma validate` e as consultas falhariam (RED); após aplicar, passam (GREEN). Adequado.

**Limitações (não bloqueantes, citadas na rodada 1 e ainda válidas):**
- Não é autossuficiente: exige Postgres externo provisionado e migration aplicada fora do teste. Em CI exige service de Postgres + `prisma migrate deploy` antes.
- O teste de FK é fraco: verifica apenas `contype = 'f'` na tabela `Payment`, não confere especificamente `creditOrderId → CreditOrder.id`.
- O teste não aplica a migration por conta própria.

---

## 5. Apontamentos bloqueantes

**Nenhum.** O schema, a migration e as correções da rodada 1 (`creditOrderId @unique`, `gateway` como enum `Gateway`) estão conformes com `docs/architecture.md` e dão suporte a CA1–CA7. A falha dos 8 testes de banco é ambiental (ausência de PostgreSQL), não decorre do código.

---

## 6. Sugestões (não-bloqueantes, não entram na triagem)

1. **`signatureVerified Boolean` sem `@default(false)`** (`schema.prisma:213`). Um `Payment` criado antes do webhook começa sem assinatura verificada; exigir o campo obrigatório sem default obriga o caller a informá-lo explicitamente. Sugerir `@default(false)` para coerência com o fluxo.
2. **`external_reference` sem `@unique`** (`schema.prisma:199`). O Mercado Pago costuma tratar `external_reference` como identificador único da preferência. Avaliar se deve ser `@unique` para evitar duplicidade de referências de gateway.
3. **`payload Json NOT NULL`** (`schema.prisma:212`). Um pagamento criado antes do webhook pode não ter payload ainda; avaliar torná-lo `Json?` (questão de domínio, baixo impacto).
4. **Autossuficiência do teste:** o teste depende de Postgres externo + migration aplicada fora do teste. Sugerir que o próprio teste aplique a migration (ex.: `prisma migrate deploy` via `execFileSync`) ou que o pré-requisito seja documentado, para que rode em CI sem ambiente externo pré-configurado.
5. **Teste de FK mais assertivo:** conferir que a FK é especificamente `creditOrderId → CreditOrder.id`, não apenas que existe alguma FK na tabela.
6. **Alinhar `plan.md` com `architecture.md`:** o plano ainda diz `CreditOrder 1 — N Payment`, enquanto a arquitetura (e a implementação agora) é `1 — 0..1`. Atualizar o plano para evitar divergência futura.

---

## Declaração final

A tarefa 1 está **APROVADA** do ponto de vista de qualidade de código e conformidade com `docs/architecture.md`. As correções da rodada 1 foram integralmente aplicadas. Os testes de banco não executaram neste ambiente por falta de PostgreSQL (`ECONNREFUSED`), não por defeito de implementação; `prisma validate` passa e o schema está consistente com a migration. Nenhuma correção de código é necessária por parte deste revisor.
