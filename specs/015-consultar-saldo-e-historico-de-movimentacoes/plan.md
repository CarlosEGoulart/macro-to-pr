<!-- 📐 MODELO — não é um plano de verdade, e por isso mora em `docs/`, e não em `specs/`.
     O `/utf-issue <n>` gera `specs/<NNN>-<slug>/plan.md` com esta forma, depois de
     você aprovar a spec. O `/utf-task` lê as caixas `- [ ]` daqui para saber qual é
     a próxima tarefa, e marca `- [x]` quando você autoriza o commit. -->

# Plano — Issue #15

## Decisões técnicas

### Entidades Prisma (`apps/api/prisma/schema.prisma`)
- **`CreditBalance`**: `developerId` (uuid, PK, FK → `Developer.id` — 1:1), `amount` (Int — saldo atual de créditos), `updatedAt` (DateTime, `@updatedAt`).
- **`CreditMovement`**: `id` (uuid, PK), `developerId` (uuid, FK → `Developer.id`), `type` (enum: "Credit"\|"Debit"), `amount` (Int — quantidade adicionada/consumida), `balanceAfter` (Int — saldo após o movimento), `source` (enum: "CreditOrder"\|"ExecutionAttempt"\|"Refund"), `sourceId` (String — id da fonte: CreditOrder id ou Task id), `createdAt` (DateTime).
- Relação: `Developer` 1 — 1 `CreditBalance`; `Developer` 1 — N `CreditMovement`.

### Módulo `credits` (`apps/api/src/modules/credits/`)
- Segue padrão Controller → Service → Repository + Prisma, importando `PrismaModule`.
- Rotas protegidas por JWT (`JwtAuthGuard`).
- Isolamento: só o dono do `Developer` pode consultar seu Saldo e suas movimentações.

### Endpoints
1. **`GET /credits/saldo`** (protegido por JWT): devolve `{ saldo: number }` com o saldo atual do desenvolvedor autenticado.
2. **`GET /credits/movimentacoes`** (protegido por JWT): devolve lista de `{ id, tipo, quantidade, saldoApós, origem, idDaOrigem, data }` ordenada por data decrescente.

### Isolamento (ID9)
- Cada desenvolvedor só pode consultar seu próprio Saldo e suas próprias movimentações.
- Tentativa de consultar saldo ou movimentações de outro desenvolvedor → 403/404.

## Tarefas

<!-- 📏 to: cada tarefa é UM critério de aceitação inteiro, ponta a ponta,
     ou um passo técnico que sozinho não prova nada mas destrava o próximo.
     Se ao descrever você usa "e" duas vezes, são duas tarefas.
     Mais de 10 tarefas: a história é grande demais, divida em duas Issues.
     Toda tarefa começa pelo teste (RED), então toda tarefa cita o critério que prova. -->

- [x] **Tarefa 1 — Entidades CreditBalance e CreditMovement no schema + migration**
  - Cobre: suporte de dados a CA1–CA6; requisito de entrega "saldo e movimentações são entidades separadas, e o desenvolvedor só consulta o seu próprio".
  - Teste primeiro: passo técnico, não prova sozinho; destrava a Tarefa 2 (sem schema não há consulta de saldo nem histórico).
  - Arquivos previstos: `apps/api/prisma/schema.prisma`, nova migration (`prisma/migrations/`).

- [x] **Tarefa 2 — Rota GET /credits/saldo devolve o saldo atual do desenvolvedor**
  - Cobre: requisito de US13 "consultar Saldo"; CA1 (saldo reflete compra confirmada).
  - Teste primeiro: teste de integração que chama `GET /credits/saldo` com token válido, espera 200 com `saldo` não negativo; sem token, espera 401. Falha antes da rota existir.
  - Arquivos previstos: `apps/api/src/modules/credits/saldo.controller.ts`, `saldo.module.ts`, DTO de resposta.

- [x] **Tarefa 3 — Rota GET /credits/movimentacoes devolve o histórico de movimentações**
  - Cobre: requisito de US13 "consultar Saldo e histórico de Movimentações"; CA2 (cada movimentação com origem, data, quantidade), CA3 (movimentação de entrada vinculada ao Pedido), CA4 (movimentação de saída vinculada à Tarefa/Tentativa), CA5 (saldo inalterado quando não há movimentações).
  - Teste primeiro: teste de integração que chama `GET /credits/movimentacoes` com token válido, espera 200 com lista de movimentações. Falha antes da rota existir.
  - Arquivos previstos: `apps/api/src/modules/credits/movimentacoes.controller.ts`, `movimentacoes.module.ts`, DTO de resposta.

- [x] **Tarefa 4 — Isolamento de desenvolvedor no saldo e histórico**
  - Cobre: CA6 (consulta de Saldo/ histórico de outro Desenvolvedor → acesso impedido).
  - Teste primeiro: teste de integração que chama `GET /credits/saldo` ou `GET /credits/movimentacoes` com token de outro desenvolvedor, espera 403/404. Falha antes da regra existir.
  - Arquivos previstos: `apps/api/src/modules/credits/saldo.service.ts`, `apps/api/src/modules/credits/movimentacoes.service.ts` (verificação de dono).

- [ ] **Tarefa 5 — Teste de integração: saldo reflete compra após confirmação (CA1, CA3)**
  - Cobre: CA1, CA7; requisito de entrega "saldo reflete a compra confirmada".
  - Teste primeiro: teste que confirma pagamento via webhook (cenário aprovado) e verifica que o `CreditBalance` do desenvolvedor reflete os créditos do pacote. Falha antes da confirmação existir.
  - Arquivos previstos: `apps/api/test/credits.e2e-spec.ts` (+ casos de saldo após pagamento).

- [ ] **Tarefa 6 — Teste de integração: histórico mostra movimentações (CA2, CA3, CA4)**
  - Cobre: CA2, CA3, CA4; requisito de entrega "cada movimentação com origem, data, quantidade adicionada ou consumida".
  - Teste primeiro: teste que confirma pagamento via webhook e executa uma tarefa, depois consulta o histórico e verifica movimentações de entrada e saída corretas. Falha antes do comportamento existir.
  - Arquivos previstos: `apps/api/test/credits.e2e-spec.ts` (+ casos de histórico após pagamento e execução).

- [ ] **Tarefa 7 — Teste de integração: isolamento de saldo e histórico entre desenvolvedores (CA6)**
  - Cobre: CA6 (consulta de Saldo/ histórico de outro Desenvolvedor → acesso impedido).
  - Teste primeiro: teste de integração que chama `GET /credits/saldo` ou `GET /credits/movimentacoes` com token de outro desenvolvedor, espera 403/404. Falha antes da regra existir.
  - Arquivos previstos: `apps/api/test/credits.e2e-spec.ts` (+ casos de isolamento).

- [x] **Tarefa 8 — Corrigir CreditBalance.amount usar créditos (creditsAmount) em vez de preço em centavos (priceCents)**
  - Cobre: CA1 (saldo reflete a compra em créditos, não em centavos).
  - Teste primeiro: o teste da Tarefa 5 já existe e falha porque o código grava `priceCents` em vez de `creditsAmount`. Corrigir o código de produção para usar `creditOrder.creditsAmount` em vez de `payment.amountCents` ao salvar `CreditBalance` e `CreditMovement`.
  - Arquivos previstos: `apps/api/src/modules/payments/payments.service.ts` (linhas ~323-324).

## Critérios sem tarefa

<!-- Precisa ficar vazio. Se sobrou critério aqui, falta tarefa. -->

-
