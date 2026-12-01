# Parecer — Tarefa 1, rodada 1 — revisor-conformidade

Veredito: APROVADO

Apontamentos: nenhum.

Observações:
- O diff altera exatamente os dois arquivos previstos pela tarefa: `apps/api/prisma/schema.prisma` (modificado) e a nova migration `apps/api/prisma/migrations/20261129000000_add_credit_package_and_credit_order/migration.sql` (novo). Não há alteração de controller, service, DTO ou qualquer outro arquivo fora do escopo.
- O schema declara `enum CreditOrderStatus` com `AwaitingPayment`, `Paid`, `NotPaid`; `model CreditPackage` com `id @db.Uuid`, `name`, `creditsAmount`, `priceCents`, `active @default(true)`, `sortOrder @default(0)`, `createdAt @default(now())`, `creditOrders CreditOrder[]`; e `model CreditOrder` com `id @db.Uuid`, `developerId @db.Uuid`, `packageId @db.Uuid`, `creditsAmount`, `priceCents`, `status CreditOrderStatus @default(AwaitingPayment)`, `createdAt @default(now())`, `paidAt DateTime?`, e relações `developer Developer @relation(...)` e `package CreditPackage @relation(...)` (apps/api/prisma/schema.prisma:159-187).
- O lado inverso `creditOrders CreditOrder[]` está presente em `Developer` (apps/api/prisma/schema.prisma:127).
- A migration cria o enum `CreditOrderStatus`, as tabelas `CreditPackage` e `CreditOrder`, e as duas FKs: `developerId → Developer.id` e `packageId → CreditPackage.id`, ambas `ON DELETE RESTRICT ON UPDATE CASCADE` (migration.sql:1, 3-12, 14-23, 25-30).
- Como passo técnico (dados apenas), não prova nenhum CA isolado, mas o schema é compatível com CA1–CA5: `status @default(AwaitingPayment)`, cópia de `creditsAmount`/`priceCents` do pacote no pedido, `paidAt` opcional, ausência de `CreditMovement`, FK de desenvolvedor para isolamento de dono, e status persistido para consulta posterior (abandono).

Não editei código, não comitei. Devolvo apenas o texto do parecer.
