**Veredito: NÃO APROVADO — há 1 apontamento bloqueante (inconformidade com `docs/architecture.md`).** As sugestões estão listadas separadamente e não entram na triagem.

---

### Resultado do teste executado

Comando: `cd apps/api && npx vitest run test/prisma-schema-migration.spec.ts`

```
Test Files  1 passed (1)
Tests  6 passed (6)
```

- `prisma validate` passa (schema sintaticamente válido).
- No banco de teste existem: tabela `Payment`, índice único `Payment_gatewayPaymentId_key`, FK de `Payment.creditOrderId`, coluna `external_reference` em `CreditOrder` e enum `PaymentStatus`.

---

### O que está conforme (positivos, sem necessidade de ajuste)

- `prisma validate` passa; o schema é válido.
- A migration espelha fielmente o schema: `CREATE TYPE PaymentStatus`, `CREATE TABLE Payment` (PK `id`), `CREATE UNIQUE INDEX` em `gatewayPaymentId`, `AddForeignKey` (`creditOrderId → CreditOrder.id`, `ON DELETE RESTRICT / ON UPDATE CASCADE`) e `ALTER TABLE CreditOrder ADD COLUMN external_reference`. Ordem lógica (enum → tabela → índice → FK → alter table).
- `gatewayPaymentId @unique` implementado — suporte direto à idempotência exigida pela **CA6** (`gatewayPaymentId`).
- `Payment` é entidade separada de `CreditOrder`; `external_reference` existe em `CreditOrder` — atende o requisito de entrega ("pedido e pagamento são entidades separadas, e o identificador do gateway está guardado").
- Enum `PaymentStatus` (`AwaitingConfirmation`, `Confirmed`, `NotApproved`) em PascalCase, coerente com as demais enums do schema (`CreditOrderStatus`, `TaskStatus`, etc.).
- Convenções de nomeação respeitadas: camelCase em campos, `@id @default(uuid()) @db.Uuid` em `id` e FKs, coerente com modelos existentes (`Developer`, `CreditOrder`, `CreditPackage`…).
- Nomenclatura da migration segue convenção Prisma (timestamp + slug descritivo).
- Teste: 6 casos com isolamento por pool, usa `prisma validate` mais consultas diretas ao Postgres; comportamento RED→GREEN adequado a um passo técnico (antes do schema/migration, `prisma validate` e as consultas falhariam).

---

### Apontamento bloqueante (inconformidade com `docs/architecture.md`)

**Ausência de unicidade em `creditOrderId` (`Payment` 1:N por pedido, quando a arquitetura declara 1:0..1).**

Evidências:
- `apps/api/prisma/schema.prisma`, linha 203: `creditOrderId String @db.Uuid` — **sem `@unique`**.
- `apps/api/prisma/migrations/…/migration.sql`: não há `UNIQUE` constraint nem índice único em `Payment.creditOrderId`; apenas a FK.
- `docs/architecture.md`, seção 3 (Glossário, item "Pagamento"): `creditOrderId (UK e FK → CreditOrder — no máximo um Pagamento por Pedido)`.
- `docs/architecture.md`, seção 5, item 9: `CreditOrder 1 — 0..1 Payment (… no máximo um Pagamento por Pedido)`; ER diagram: `CreditOrder ||--o| Payment`.

Consequência: o schema/migration permitem **vários pagamentos por pedido**, contradizendo a régua estrutural da arquitetura (unicidade / 1:0..1).

Contexto de conflito entre documentos: o `plan.md` (Tarefa 1) defende explicitamente `CreditOrder 1 — N Payment` ("um pedido pode ter mais de um pagamento: o recusado e, depois, o aprovado"), o que entra em conflito com `architecture.md`. Cabe ao autor alinhar os dois documentos — ou adicionar `@unique` em `creditOrderId` (e refletir na migration), alinhado à arquitetura, ou atualizar `architecture.md`/`plan.md` para 1:N. Enquanto não resolvido, a tarefa fica **inconforme com `docs/architecture.md`**, por isso o veredito é não aprovado.

---

### Sugestões (não-bloqueantes, não entram na triagem)

1. **`gateway` como `String` livre.** O `plan.md` e a arquitetura indicam `gateway` como enum ("MercadoPago"). Sugestão: criar enum `Gateway` para evitar valores inválidos e refletir o plano/arquitetura.
2. **Sem índice em `creditOrderId` (FK).** PostgreSQL não indexa FKs automaticamente; consultas `WHERE creditOrderId = ?` (buscar pagamentos de um pedido) farão seq scan. Sugestão: adicionar `@index` / índice. (Nota: o código existente também não indexa outras FKs, então isto é consistente com o estilo atual, ainda que não seja a melhor prática isolada.)
3. **Teste não é autossuficiente.** Pressupõe um Postgres já provisionado em `localhost:5432` (usuário `app`, banco `appdb`) com a migration aplicada via `prisma migrate deploy` executada fora do teste. Em CI, exige service de postgres + migrate antes dos testes. Não bloqueia esta tarefa, mas torna o teste dependente de ambiente externo.
4. **Teste de FK pouco assertivo.** Verifica apenas que existe `contype='f'` na tabela Payment, não que a FK é especificamente `creditOrderId → CreditOrder.id`.
5. **`payload` é `NOT NULL`.** Um `Payment` criado antes do webhook pode não ter payload ainda; avaliar se deveria ser `Json?` (opcional). Questão de domínio, de baixo impacto.
