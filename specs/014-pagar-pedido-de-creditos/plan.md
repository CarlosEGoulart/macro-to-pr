<!-- 📐 MODELO — não é um plano de verdade, e por isso mora em `docs/`, e não em `specs/`.
     O `/utf-issue <n>` gera `specs/<NNN>-<slug>/plan.md` com esta forma, depois de
     você aprovar a spec. O `/utf-task` lê as caixas `- [ ]` daqui para saber qual é
     a próxima tarefa, e marca `- [x]` quando você autoriza o commit. -->

# Plano — Issue #14

## Decisões técnicas

### Entidades Prisma (`apps/api/prisma/schema.prisma`)
- **`Payment`**: `id` (uuid, PK), `creditOrderId` (FK → `CreditOrder`), `gateway` (enum: "MercadoPago"), `gatewayPaymentId` (**@@unique**, String — identificador do pagamento no gateway), `amountCents` (Int), `status` (enum: "AwaitingConfirmation|Confirmed|NotApproved"), `payload` (JSON), `signatureVerified` (Boolean), `createdAt` (DateTime), `confirmedAt?` (DateTime?).
- **`CreditOrder`**: adicionar campo `external_reference` (String — id do pedido, ponte com o gateway).
- Relação: `CreditOrder` 1 — N `Payment` (um pedido pode ter mais de um pagamento: o recusado e, depois, o aprovado).

### Módulo `payments` (`apps/api/src/modules/payments/`)
- Segue padrão Controller → Service → Repository + Prisma, importando `PrismaModule`.
- **Webhook é público** (sem JWT — chamado pelo Mercado Pago). Marcar rota com `@Public()` (ou equivalentemente, não aplicar `JwtAuthGuard` nesta rota específica).
- Variáveis de ambiente (só no `.env`, nunca no repositório; `.env.example` tem apenas os nomes):
  - `PAGAMENTO_ACCESS_TOKEN` (Access Token de teste, `TEST-…`)
  - `PAGAMENTO_PUBLIC_KEY` (Public Key de teste, do mesmo par)
  - `PAGAMENTO_WEBHOOK_SECRET` (assinatura secreta do webhook)

### Endpoints
1. **`GET /pagamentos/configuracao`** (protegido por JWT): devolve `{ publicKey: string }` com a `PAGAMENTO_PUBLIC_KEY`.
2. **`POST /credit-orders/:id/pagamento`** (protegido por JWT, só o dono do pedido): cria `Payment` no banco com status `AwaitingConfirmation`, chama o gateway (`POST /v1/payments`) com `transaction_amount` (do banco, nunca do navegador), `token`, `payment_method_id`, `installments: 1`, `payer.email`, `payer.identification`, `external_reference` (id do pedido), `X-Idempotency-Key` (id do Payment). Grava `id` e `status` da resposta.
3. **`POST /webhooks/mercadopago`** (público): verifica assinatura HMAC-SHA256, consulta o pagamento no gateway (`GET /v1/payments/{id}` via `GatewayService`), processa em transação atômica Prisma (`Payment` + `CreditOrder` + `CreditBalance` + `CreditMovement`), idempotência por `gatewayPaymentId` único + máquina de estados. Responde `200` rápido. Assinatura inválida → `401`, nada muda.

### Verificação de assinatura do webhook (obrigatório)
- Manifesto exato: `id:[data.id];request-id:[x-request-id];ts:[ts];` (com `;` no final).
- `data.id` vem da **query string** (URL), não do corpo.
- `x-request-id` vem do cabeçalho.
- `ts` vem do cabeçalho `x-signature` (parte `ts=...`).
- Calcular HMAC-SHA256 com `PAGAMENTO_WEBHOOK_SECRET`.
- Comparar com `crypto.timingSafeEqual` (não `===`).
- `x-signature` formato: `ts=1742505638683,v1=ced36ab6...`.
- Opcional: `toleranceSeconds` para recusar notificações com `ts` muito antigo.

### `GatewayService`
- Métodos: `cobrar(dados)` e `buscarPagamento(id)`.
- Deve ser dublável em testes (injeção de dependência / provider trocável no módulo de teste).

### Máquina de estados (documentar em `docs/architecture.md`)
- Transições permitidas: `aguardando → pago`, `aguardando → em análise`, `em análise → pago`, `em análise → recusado`, `pago → estornado`.
- Transições proibidas: `pago → em análise`, `pago → aguardando`, `recusado → pago`, etc.
- Efeitos colaterais (status do pedido, `CreditMovement`, `CreditBalance`) só acontecem quando o status muda de verdade (transição permitida), dentro de uma transação Prisma `$transaction`.

### Frontend (Card Payment Brick)
- SDK carregado de `https://sdk.mercadopago.com/js/v2` (não copiado para o projeto).
- `new MercadoPago(publicKey, { locale: 'pt-BR' })`.
- `mp.bricks().create('cardPayment', 'formulario-cartao', {...})`.
- `initialization`: `amount` (só para exibir), `payer.email` (e-mail da conta logada).
- `onSubmit` envia `token`, `payment_method_id`, `identificação` (CPF). **Nunca envia valor.**

### Critérios de aceite (CA1–CA7)
- **CA1**: Pagamento confirmado → `CreditOrder` em `Paid`, créditos adicionados ao Saldo.
- **CA2**: Confirmação ainda não recebida → `CreditOrder` permanece `AwaitingPayment`, saldo inalterado.
- **CA3**: Sessão expirada → reautenticar, depois retoma o Pedido automaticamente; sem repetir pagamento nem liberar créditos sem confirmação.
- **CA4**: Assinatura inválida → `401`, Pedido não pago, nenhum crédito adicionado.
- **CA5**: Pagamento não aprovado → `CreditOrder` em `NotPaid`, nenhum crédito, identificável pelo desenvolvedor (notificação na tela).
- **CA6**: Mesma confirmação recebida mais de uma vez → créditos não adicionados segunda vez (idempotência).
- **CA7**: Pagamento confirmado → Saldo reflete a compra realizada.

## Tarefas

<!-- 📏 O tamanho certo: cada tarefa é UM critério de aceitação inteiro, ponta a ponta,
     ou um passo técnico que sozinho não prova nada mas destrava o próximo.
     Se ao descrever você usa "e" duas vezes, são duas tarefas.
     Mais de 10 tarefas: a história é grande demais, divida em duas Issues.
     Toda tarefa começa pelo teste (RED), então toda tarefa cita o critério que prova. -->

- [x] **Tarefa 1 — Entidades Payment e external_reference no schema + migration**
  - Cobre: suporte de dados a CA1–CA7; requisito de entrega "pedido e pagamento são entidades separadas, e o identificador do gateway está guardado".
  - Teste primeiro: passo técnico, não prova sozinho; destrava a Tarefa 2 (sem schema não há webhook nem cobrança).
  - Arquivos previstos: `apps/api/prisma/schema.prisma`, nova migration (`prisma/migrations/`).

- [x] **Tarefa 2 — Rota GET /pagamentos/configuracao devolve a Public Key**
  - Cobre: requisito de US12 "o formulário do gateway aparece dentro da sua página"; requisito de entrega "a Public Key chega à tela pela sua API".
  - Teste primeiro: teste de integração que chama `GET /pagamentos/configuracao` com token válido, espera 200 com `publicKey` não vazia; sem token, espera 401. Falha antes da rota existir.
  - Arquivos previstos: `apps/api/src/modules/payments/payments.controller.ts`, `payments.module.ts`, DTO de resposta.

- [x] **Tarefa 3 — Endpoint POST /credit-orders/:id/pagamento cria pagamento e cobra o gateway**
  - Cobre: requisito central "o valor do pedido é calculado no servidor" (nunca o preço chega do navegador); "chave de idempotência na cobrança"; servidor recebe apenas `token`, `payment_method_id`, `identificação` do navegador; "a cobrança leva chave de idempotência e o external_reference com o id do pedido"; "a rota de cobrar exige login e só aceita o dono do pedido".
  - Teste primeiro: teste de integração que chama `POST /credit-orders/:id/pagamento` com token válido, espera 201 com `Payment` criado e `gatewayPaymentId` preenchido; confirma que `transaction_amount` veio do banco (não do corpo da requisição); teste com token de outro desenvolvedor, espera 403/404 (isolamento). Falha antes do endpoint existir.
  - Arquivos previstos: `apps/api/src/modules/payments/payments.controller.ts` (nova rota), `payments.service.ts` (método `cobrar`), `payments.repository.ts` (método `createPayment`), `GatewayService` (dublável), `credits.e2e-spec.ts` (+ casos de cobrança e isolamento).

- [x] **Tarefa 4 — Webhook POST /webhooks/mercadopago verifica assinatura, consulta o gateway e atualiza o pedido**
  - Cobre: CA1 (pagamento aprovado → `Paid`, créditos ao Saldo), CA4 (assinatura inválida → `401`, nada muda), CA6 (mesma notificação duas vezes → efeitos colaterais só uma vez); requisitos de entrega "webhook público e verifica assinatura antes de tudo", "assinatura com validador oficial ou HMAC com timingSafeEqual", "notificação inválida rejeitada + teste", "notificação repetida não duplica + teste", "webhook consulta o pagamento no gateway".
  - Teste primeiro: teste automatizado que monta notificação assinada com HMAC-SHA256 (`ts=...,v1=...`) usando o segredo do `.env`, manifesto `id:[data.id];request-id:[x-request-id];ts:[ts];`, `data.id` na query string, comparação com `crypto.timingSafeEqual`; envia para o endpoint, espera `200`; teste com assinatura errada, espera `401`; teste chamando duas vezes com mesma notificação, espera nenhum efeito duplicado. Usa dublê do `GatewayService` que devolve `approved`. Falha antes do endpoint existir.
  - Arquivos previstos: `apps/api/src/modules/payments/payments.controller.ts` (nova rota pública com `@Public()`), `payments.service.ts` (método `processarWebhook`), `payments.repository.ts`, DTOs de webhook, `test/payments.e2e-spec.ts` (novo arquivo de teste do webhook).

- [x] **Tarefa 5 — Webhook trata pagamento não aprovado e em análise**
  - Cobre: CA5 (pagamento recusado → `CreditOrder` em `NotPaid`, nenhum crédito, identificável; pagamento em análise → não muda para pago); requisito de entrega "status do pedido decidido pelo que o gateway disse ao servidor, nunca pelo navegador".
  - Teste primeiro: teste de integração com dublê do `GatewayService` devolvendo `rejected`, espera `CreditOrder` em `NotPaid`, sem `CreditMovement` de entrada; dublê devolvendo `pending`, espera status inalterado. Falha antes da regra existir.
  - Arquivos previstos: `apps/api/src/modules/payments/payments.service.ts` (+ spec), `test/payments.e2e-spec.ts` (+ casos de recusado/em análise).

- [x] **Tarefa 6 — Frontend: Card Payment Brick, notificação Não pago, retomada automática após login**
  - Cobre: CA2 (confirmação ainda não recebida → `AwaitingPayment`, saldo inalterado), CA3 (sessão expirada → redireciona login, depois retoma o Pedido automaticamente), CA5 (notificação na tela quando o Pedido está em `Não pago`).
  - Teste primeiro: teste de componente/integração do front que simula retorno com sessão expirada e verifica redirecionamento para login + retomada automática do Pedido; teste que exibe notificação quando estado é `Não pago`. Falha antes do comportamento existir.
  - Arquivos previstos: `apps/web/src/features/credits/` (tela de consulta/estado do Pedido, Card Payment Brick), `apps/web/src/features/credits/*.test.tsx`, rota `GET /pagamentos/configuracao` consumida pelo front.

- [x] **Tarefa 7 — Teste de regressão CA7 — saldo reflete compra após confirmação + máquina de estados no architecture.md**
  - Cobre: CA7 (pagamento confirmado → Saldo reflete a compra); requisito de documentação "máquina de estados no `architecture.md`, com transições proibidas".
  - Teste primeiro: teste que confirma pagamento via webhook (cenários APRO/aprovado, OTHE/recusado, CONT/em análise) e verifica que o `CreditBalance` do desenvolvedor reflete os créditos do pacote apenas no caso aprovado. Falha antes da confirmação existir.
  - Arquivos previstos: `apps/api/test/credits.e2e-spec.ts` (+ casos de saldo após pagamento), `docs/architecture.md` (máquina de estados do pedido).

- [x] **Tarefa 8 — Criar .env.example com os nomes das variáveis de ambiente**
  - Cobre: requisito do plan.md (Tarefa 2) "`.env.example` tem apenas os nomes" das variáveis `PAGAMENTO_ACCESS_TOKEN`, `PAGAMENTO_PUBLIC_KEY`, `PAGAMENTO_WEBHOOK_SECRET`.
  - Teste primeiro: passo técnico, não prova sozinho; verifica que o arquivo existe e contém apenas os nomes das variáveis, sem valores. Falha antes do arquivo existir.
  - Arquivos previstos: `.env.example` (raiz do repositório).

- [ ] **Tarefa 9 — Alinhar nomes de variáveis de ambiente**
  - Cobre: requisito de entrega "a Public Key chega à tela pela sua API" e consistência com `docs/architecture.md` seção 8 (`MERCADO_PAGO_*`).
  - Teste primeiro: passo técnico, verifica que o código e a architecture.md usam o mesmo nome de variável para `PUBLIC_KEY` e `WEBHOOK_SECRET`. Falha antes do alinhamento.
  - Arquivos previstos: `apps/api/src/modules/payments/payments.controller.ts`, `apps/api/src/modules/payments/payments.service.ts`, `docs/architecture.md`, `.env.example`.

- [ ] **Tarefa 10 — Reexecutar auditoria final com SHA base correto**
  - Cobre: requisito do `/utf-issue` Passo 4 — auditoria compara o diff inteiro da branch contra o `spec.md` original.
  - Teste primeiro: passo técnico, não prova sozinho; verifica que o SHA base usado na auditoria é o commit inicial da branch antes de qualquer código da Issue. Falha antes da reauditoria.
  - Arquivos previstos: nenhum arquivo de código (reexecução do `auditor-final` sobre o diff completo da branch).

## Critérios sem tarefa

<!-- Precisa ficar vazio. Se sobrou critério aqui, falta tarefa. -->

-
