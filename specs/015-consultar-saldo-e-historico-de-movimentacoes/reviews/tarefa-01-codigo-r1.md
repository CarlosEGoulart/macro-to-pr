# Parecer do Revisor-Código — Tarefa 1 (Rodada 1)

## Veredito: APROVADO

Não há apontamentos bloqueantes. O schema, a migration e o arquivo de teste estão conformes com `docs/architecture.md`, e o teste executado passou (9/9).

### O que foi verificado

**Diff examinado (`git diff e471c19`)** — as mudanças são exatamente as previstas:
- `apps/api/test/prisma-schema-credit.spec.ts` (novo, 169 linhas)
- `apps/api/prisma/schema.prisma` — não modificado (já continha os modelos corretos)
- `apps/api/prisma/migrations/20261203152936_add_credit_balance_and_credit_movement/migration.sql` — não modificado (já existia em HEAD)

### 1. Avaliação contra `docs/architecture.md`

**`model CreditBalance`** (schema.prisma, linhas 233–239):
| Item | Esperado (architecture.md) | Implementado | Status |
|------|----------------------------|--------------|--------|
| `developerId` PK, FK → `Developer.id` (1:1) | Glossário #134, ER 265–269 | `developerId @id @db.Uuid`, relação `Developer` | ✅ |
| `amount` Int | Glossário #134 | `amount Int` | ✅ |
| `updatedAt` DateTime `@updatedAt` | Glossário #134 | `updatedAt DateTime @updatedAt` | ✅ |
| Relação `Developer` 1–1 `CreditBalance` | Glossário #166 | `creditBalance CreditBalance?` em `Developer` | ✅ |

**`model CreditMovement`** (schema.prisma, linhas 241–252):
| Item | Esperado | Implementado | Status |
|------|----------|--------------|--------|
| `id` uuid PK | Glossário #149, ER 271–280 | `@id @default(uuid()) @db.Uuid` | ✅ |
| `developerId` uuid FK → `Developer.id` | Glossário #149 | `developerId @db.Uuid` + relação | ✅ |
| `type` enum Credit/Debit | Glossário #149 | `MovementType` | ✅ |
| `amount` Int | Glossário #149 | `Int` | ✅ |
| `balanceAfter` Int | Glossário #149 | `Int` | ✅ |
| `source` enum CreditOrder/ExecutionAttempt/Refund | Glossário #149 | `MovementSource` | ✅ |
| `sourceId` String | Glossário #149 | `String` | ✅ |
| `createdAt` DateTime default now | Glossário #149 | `@default(now())` | ✅ |
| Relação `Developer` 1–N `CreditMovement` | Glossário #167 | `creditMovements CreditMovement[]` | ✅ |

**Enums** (schema.prisma, linhas 222–231): `MovementType` (`Credit`, `Debit`) e `MovementSource` (`CreditOrder`, `ExecutionAttempt`, `Refund`) — exatamente como no glossário e diagrama ER.

**Convenções gerais**: UUIDs com `@db.Uuid` e `@default(uuid())`, camelCase em campos, `createdAt`/`updatedAt` com defaults — seguem o padrão do restante do schema. ✅

**Migration SQL** (`20261203152936_add_credit_balance_and_credit_movement/migration.sql`):
- Cria enuns `MovementType` e `MovementSource` com os valores corretos ✓
- Cria tabela `CreditBalance` com PK, `amount` DEFAULT 0, `updatedAt` NOT NULL, FK → `Developer(id)` com `ON DELETE RESTRICT ON UPDATE CASCADE` ✓
- Cria tabela `CreditMovement` com PK UUID, FK `developerId` NOT NULL, `type`/`amount`/`balanceAfter`/`source`/`sourceId`/`createdAt` NOT NULL ✓
- Ordem lógica: enum → tabela → FK ✓

### 2. Avaliação do arquivo de teste (`apps/api/test/prisma-schema-credit.spec.ts`)

**Clareza e estrutura**: `describe` bem nomeado (`Tarefa 1 — CreditBalance e CreditMovement no schema + migration`), 9 `it` isolados, cada um testando um aspecto específico do schema. ✅

**Isolamento**: cada teste abre e fecha seu próprio `pg.Pool` (`try/finally`), sem mutação de dados compartilhada. ✅

**Uso adequado de Prisma**: mistura `prisma validate` (CLI) com consultas diretas via `pg`. Adequado para teste de infraestrutura de schema/migration (não usa Prisma Client para asserções de banco). ✅

**TDD (RED/GREEN)**: como passo técnico, antes do schema/migration o `prisma validate` e as consultas falhariam (RED); após aplicar, passam (GREEN). Adequado. O teste já nasce GREEN porque o schema e a migration já existiam no base (criados na Tarefa 1 da US12, Tarefa 1 da Issue #14). ✅

### 3. Execução do teste

Comando executado: `cd apps/api && npx vitest run test/prisma-schema-credit.spec.ts`

```
Test Files  1 passed (1)
Tests       9 passed (9)
Duration    1.82s
```

**Resultado: passou (9/9).** O banco de teste (`postgresql://app:app@localhost:5432/appdb`) estava disponível e o schema é válido.

### 4. Apontamentos bloqueantes

**Nenhum.** Não há violação do `docs/architecture.md`, nem ausência de coluna/FK/enum, nem não-conformidade com os critérios de aceitação CA1–CA6 no escopo de dados desta tarefa.

### 5. Sugestões (não-bloqueantes, não entram na triagem)

1. **Desalinhamento `sourceId`**: o diagrama ER (linha 278 do architecture.md) declara `uuid sourceId`, mas o schema usa `String` (mapeado como `TEXT`) e a migration não cria FK (referencia `CreditOrder.id` ou `Task.id` de forma polimórfica). Funciona, mas diverge do diagrama. Sugestão: alinhar o tipo com o diagrama ou documentar a intenção polimórfica.
2. **Default de `amount`**: o schema declara `amount Int` sem default, enquanto a migration usa `DEFAULT 0`. Pequena divergência schema ↔ SQL.
3. **Índice em `CreditMovement.developerId`**: o Prisma não cria índice automático em FKs no PostgreSQL. Como o histórico será filtrado por `developerId` e ordenado por `createdAt`, um índice composto `(developerId, createdAt)` evitaria varredura sequencial à medida que o histórico cresce. (Performance, não funcionalidade.)
4. **Credenciais fixas no teste vs. CI**: o teste hard-coda `app/app/appdb`, enquanto o `architecture.md` (seção 9) declara `POSTGRES_USER: test`, `POSTGRES_PASSWORD: test`, `POSTGRES_DB: macro2pr_test` para o CI. Se este spec entrar no CI, o teste falhará. Sugestão: parametrizar via variável de ambiente com fallback.

---

**Declaração:** sou somente-leitura; não editei nem corrigi nada no trabalho do implementador. O veredito é **APROVADO** com sugestões opcionais listadas acima, que não bloqueiam o avanço para a Tarefa 2.
