<!-- 📐 MODELO — não é um plano de verdade, e por isso mora em `docs/`, e não em `specs/`.
     O `/utf-issue <n>` gera `specs/<NNN>-<slug>/plan.md` com esta forma, depois de
     você aprovar a spec. O `/utf-task` lê as caixas `- [ ]` daqui para saber qual é
     a próxima tarefa, e marca `- [x]` quando você autoriza o commit. -->

# Plano — Issue #13

## Decisões técnicas

- Novo módulo `credits` em `apps/api/src/modules/credits/` seguindo o padrão estabelecido (Controller → Service → Repository + Prisma), importando `PrismaModule`.
- Novas entidades Prisma em `apps/api/prisma/schema.prisma`: `CreditPackage` (id, name, creditsAmount, priceCents, active, sortOrder, createdAt) e `CreditOrder` (id, developerId, packageId, creditsAmount, priceCents, status AwaitingPayment|Paid|NotPaid, createdAt, paidAt?), com relações Developer 1–N CreditOrder e CreditOrder N–1 CreditPackage.
- Seed de pacotes de créditos executada após a migração (decisão do usuário), em script separado do repo; os testes criam seus próprios pacotes via Prisma quando necessário.
- DTOs com class-validator + Swagger: `CreateCreditOrderDto` (packageId), `CreditOrderResponseDto`, `CreditPackageResponseDto`.
- Endpoint protegido: `POST /credit-orders` (`JwtAuthGuard`), cria `CreditOrder` em `Aguardando pagamento`, copiando `creditsAmount` e `priceCents` do pacote (foto do preço), sem criar `CreditMovement` (saldo inalterado — US12/US13 cuidam do saldo).
- Regra de borda aceita pelo usuário: bloqueia a criação se já existir um `CreditOrder` em `Aguardando pagamento` para o mesmo `developerId` + `packageId`.
- Isolamento (NFR01): o desenvolvedor só cria/enxerga pedidos próprios; pedido de outro dev → 403.
- Frontend: `apiService` (método `createCreditOrder`) + tela de listar pacotes ativos e confirmar compra (decisão do usuário: backend + frontend nesta issue).

## Tarefas

<!-- 📏 Cada tarefa é UM critério de aceitação inteiro, ponta a ponta, ou um passo técnico
     que sozinho não prova nada mas destrava o próximo. Mais de 10 tarefas: divida a
     história em duas Issues. Toda tarefa começa pelo teste (RED). -->

- [x] **Tarefa 1 — Adicionar entidades de crédito ao Prisma schema e criar migration**
  - Cobre: suporte de dados a CA1–CA5 (CreditPackage, CreditOrder)
  - Teste primeiro: passo técnico, não prova sozinho; destrava a Tarefa 2 (sem schema não há endpoint)
  - Arquivos previstos: `apps/api/prisma/schema.prisma`, nova migration (`prisma/migrations/`)

- [x] **Tarefa 2 — Endpoint POST /credit-orders cria pedido válido (CA1 + CA5)**
  - Cobre: CA1 (pedido em `Aguardando pagamento`, créditos e preço copiados do pacote, saldo não alterado) e CA5 (pedido permanece aguardando, sem crédito, sem repetição automática de pagamento — garantido por design, sem webhook nesta issue)
  - Teste primeiro: teste de integração que posta um `packageId` válido, espera 201 com `status = Aguardando pagamento`, `creditsAmount` e `priceCents` iguais ao pacote, e confirma que nenhum `CreditMovement` foi criado (saldo inalterado). O teste falha antes de existir o endpoint.
  - Arquivos previstos: `apps/api/src/modules/credits/credits.module.ts`, `credits.controller.ts`, `credits.service.ts`, `credits.repository.ts`, `dto/create-credit-order.dto.ts`, `dto/credit-order.response.dto.ts`

- [x] **Tarefa 3 — Pacote inexistente ou inativo impede a criação (CA2)**
  - Cobre: CA2
  - Teste primeiro: teste unitário do serviço que espera exceção (400/NotFound) quando `packageId` não existe ou `active = false`. Falha antes da regra existir.
  - Arquivos previstos: `apps/api/src/modules/credits/credits.service.ts` (+ spec)

- [x] **Tarefa 4 — Bloqueia segundo pedido `Aguardando pagamento` para mesmo desenvolvedor e pacote (decisão de borda)**
  - Cobre: regra de borda aceita pelo usuário (complementa CA1)
  - Teste primeiro: teste que espera erro quando já existe um `CreditOrder` em `Aguardando pagamento` para aquele `developerId` + `packageId`. Falha antes da validação existir.
  - Arquivos previstos: `apps/api/src/modules/credits/credits.service.ts` (+ spec)

- [x] **Tarefa 5 — Isolamento de dados: pedido só para o dono (CA4)**
  - Cobre: CA4
  - Teste primeiro: teste que espera 403/404 ao tentar criar ou acessar um pedido vinculado a outro desenvolvedor. Falha antes do filtro de propriedade existir.
  - Arquivos previstos: `apps/api/src/modules/credits/credits.service.ts`, `credits.controller.ts` (+ specs)

- [x] **Tarefa 6 — Criação de pedido não altera o Saldo (CA3)**
  - Cobre: CA3
  - Teste primeiro: teste que consulta o saldo do desenvolvedor antes e depois de criar o pedido e confirma que não houve alteração (sem `CreditMovement` de entrada). Falha se houver movimento inesperado.
  - Arquivos previstos: `apps/api/src/modules/credits/credits.service.spec.ts` (ou e2e)

- [x] **Tarefa 7 — Frontend: apiService + tela de listar pacotes e confirmar compra**
  - Cobre: CA1 (fluxo ponta a ponta da escolha do pacote até a criação do pedido)
  - Teste primeiro: teste de componente/integração do front que simula escolha de pacote ativo e confirmação, esperando a chamada `POST /credit-orders` e o estado `Aguardando pagamento`. Falha antes do endpoint/frontend existirem.
  - Arquivos previstos: `apps/web/src/features/credits/apiService.ts` (ou reutilizar shared), `apps/web/src/features/credits/` (tela de compra), `apps/web/src/features/credits/*.test.tsx`

- [x] **Tarefa 8 — Endpoint GET /credit-packages lista pacotes ativos (pendência P1 da auditoria final)**
  - Cobre: requisito de US11 "escolher um pacote disponível" — backend que o frontend `listCreditPackages()` depende
  - Teste primeiro: teste de integração que chama `GET /credit-packages`, espera 200 com lista de pacotes ativos (`active = true`), `creditsAmount`, `priceCents`, `sortOrder`, e confirma que pacotes inativos não aparecem. Falha antes do endpoint existir.
  - Arquivos previstos: `apps/api/src/modules/credits/credits.controller.ts` (nova rota `GET /credit-packages`), `credits.service.ts` (`listCreditPackages`), `credits.repository.ts` (`findActiveCreditPackages`), `dto/credit-package.response.dto.ts`, `test/credits.e2e-spec.ts` (+ casos de `GET /credit-packages`)

## Critérios sem tarefa

<!-- Precisa ficar vazio. Se sobrou critério aqui, falta tarefa. -->

-

