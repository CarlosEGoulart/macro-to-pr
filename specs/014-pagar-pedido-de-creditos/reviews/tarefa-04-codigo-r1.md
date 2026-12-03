# Parecer de Código — Tarefa 4 (Rodada 1)

**Veredito:** APONTAMENTOS (1 bloqueante) + sugestões

## Apontamentos (bloqueiam)

**1. Créditos ao Saldo (CA1 e CA7) não podem ser persistidos — `CreditBalance` e `CreditMovement` não existem no schema.** — `payments.service.ts:processarEmTransacao` (linhas ~156–210 do diff) e `payments.repository.ts` só atualizam `Payment` → `Confirmed` e `CreditOrder` → `Paid` dentro de `prisma.$transaction`. Nunca tocam `CreditBalance` nem `CreditMovement`.

Evidência no schema (`apps/api/prisma/schema.prisma:190–218`): existem `CreditOrder`, `Payment`, `CreditPackage`, mas **não há** `model CreditBalance` nem `model CreditMovement`. O `CreditOrder` não tem campo de saldo vinculado ao desenvolvedor.

Regra violada: `architecture.md` seção 3 (glossário: `Developer 1–1 CreditBalance`, `Developer 1–N CreditMovement`) e seção 5, ID8 (transação atômica com `CreditOrder + Payment + CreditBalance + CreditMovement`); ID20/ID21 (webhook atualiza `Payment + CreditOrder + CreditBalance + CreditMovement` em transação).

Prejuízo concreto: CA1 ("créditos adicionados ao Saldo") e CA7 ("Saldo reflete a compra") não são cumpríveis com o código atual. O teste de e2e não pode validar saldo porque as tabelas não existem. A tarefa entrega metade do fluxo (confirmação do pedido) mas não o crédito ao saldo. Isso é **bloqueante** para a conformidade com a spec e a arquitetura.

## Sugestões (não bloqueiam)

- O teste e2e (`payments.e2e-spec.ts`) não cobre a criação de `CreditBalance`/`CreditMovement` porque não existem — não é falha do teste, é consequência do ponto 1. Quando essas tabelas forem criadas (tarefa 1/7 ou migration pendente), o teste deveria ser estendido para verificar saldo e movimento.
- `verificarAssinatura` usa `crypto.timingSafeEqual` com checagem de tamanho dos buffers — boa prática correta contra timing attacks.
- A consulta ao gateway (`gatewayService.buscarPagamento`) ocorre **fora** da transação Prisma — correto, não bloqueia DB com chamada externa.
- Idempotência via `gatewayPaymentId` único + check de `status === Confirmed` antes de aplicar efeitos — implementada corretamente (CA6).
- `@Public()` aplicado na rota webhook — rota pública correta.
- DTOs de webhook com `class-validator` (`@IsString`, `@IsNotEmpty`, `@IsOptional`) — conforme ID7.
- Injeção de dependência do `GatewayService` no módulo/service e dublável via `overrideProvider` no teste — conforme ID6/plan.md.
- Transação atômica `prisma.$transaction` para `Payment` + `CreditOrder` — conforme ID8.

## Observações fora do escopo deste diff

- Nenhuma. O diff toca apenas a tarefa 4.

## Execução dos testes

Comando: `cd apps/api && npx vitest run --config vitest.config.e2e.ts test/payments.e2e-spec.ts`

Resultado: **5 passed (5)** — 1 arquivo de teste, todos passaram. Isso valida o que o código faz (assinatura, 200/401, idempotência), mas **não** valida crédito ao saldo porque as tabelas não existem no schema.
