# Parecer — Tarefa 1, rodada 1 — revisor-codigo

Veredito: APROVADO

Apontamentos (se houver):
- Nenhum. O diff está dentro do escopo e segue as convenções do repositório.

Detalhes da verificação:

**Escopo dos arquivos alterados**
- Apenas `apps/api/prisma/schema.prisma` e a nova migration `apps/api/prisma/migrations/20261129000000_add_credit_package_and_credit_order/migration.sql`. Nenhuma alteração fora do escopo da Tarefa 1. ✓

**Convenções do schema.prisma**
- Modelos PascalCase: `CreditPackage`, `CreditOrder` ✓
- Enum PascalCase: `CreditOrderStatus` ✓
- Campos camelCase: `creditsAmount`, `priceCents`, `sortOrder`, `developerId`, `packageId`, `createdAt`, `paidAt` ✓
- UUIDs via `@db.Uuid` com `@id @default(uuid())` nas PKs e `@db.Uuid` nas FKs, consistente com `Developer`, `Demand`, `TaskPlan`, `Task` etc. ✓
- Timestamps com `@default(now())` em `createdAt`; `paidAt` é opcional (`DateTime?`), sem default, correto ✓
- Valores de enum em maiúsculo (PascalCase): `AwaitingPayment`, `Paid`, `NotPaid`, consistentes com `DemandStatus`, `TaskPlanStatus`, `TaskStatus` ✓
- Relacionamentos bidirecionais bem declarados com `fields`/`references`; relações inversas `creditOrders` em `Developer` e `CreditPackage` ✓
- Não há segredos, lógica de negócio ou código de aplicação — apenas definição de dados ✓

**Formato da migration**
- `CREATE TYPE "CreditOrderStatus" AS ENUM (...)` no topo, seguido de `CREATE TABLE` e depois `ADD FOREIGN KEY` — mesma ordem das migrações existentes (`create_demand`, `create_task_plan`) ✓
- Colunas de ID como `UUID NOT NULL` (não `TEXT` como no `init`, que é anterior) ✓
- `TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP` para `createdAt` ✓
- FKs com `ON DELETE RESTRICT ON UPDATE CASCADE`, idêntico a todas as FKs existentes ✓
- Nomes de constraints no padrão `{Tabela}_pkey` e `{Tabela}_{coluna}_fkey` ✓
- Nome da migration segue o padrão `YYYYMMDDHHMMSS_<descricao>` ✓

**Alinhamento com spec/architecture**
- `CreditPackage` e `CreditOrder` com os atributos do glossário da architecture.md (seção 3) e do diagrama ER (seção 4) ✓
- Sem `updatedAt` em `CreditPackage`/`CreditOrder`, consistente com o diagrama ER e glossário, que não listam `updatedAt` para essas entidades ✓
- Status `AwaitingPayment` (inglês) usado no enum, consistente com todos os enums do repo; o spec usa português (`Aguardando pagamento`) apenas na descrição em português do CA1 ✓
- Sem `CreditMovement` criado na criação do pedido (saldo inalterado), conforme CA3 e plan.md ✓

Sugestões (não entram na triagem):
- Considere adicionar `updatedAt` com `@updatedAt` a `CreditOrder` e `CreditPackage` se o domínio futuro precisar rastrear atualizações, embora o spec/architecture não exijam para estas entidades.
- A regra de borda de bloquear segundo pedido `Aguardando pagamento` para o mesmo `developerId` + `packageId` (plan.md, Tarefa 4) é de negócio e caberá ao service, não ao schema — não há nada a ajustar aqui.

Observações: A migration e o schema estão limpos, puros (DDL), e prontos para a próxima tarefa (endpoint `POST /credit-orders`). Nenhum bloqueio para seguir para a Tarefa 2.
