# Parecer do Revisor-Conformidade — Tarefa 7 (Rodada 1)

**Veredito: APROVADO**

### 1. Escopo da alteração (requisito de apenas os dois arquivos previstos)

O diff de `f3dc24ab…` toca exatamente dois arquivos, e nenhum a mais:

- `apps/api/test/credits.e2e-spec.ts` (acréscimo do bloco CA7)
- `docs/architecture.md` (acréscimo da seção 13 — máquina de estados)

Não houve modificação indevida em rotas, serviços, controllers, DTOs, schemas ou migrations. ✅

### 2. CA7 — saldo reflete a compra após confirmação aprovada

O cenário **`APRO / aprovado`** (linhas do novo bloco `describe`) verifica:

- Antes da confirmação: `creditBalance` é `null` (saldo ainda não reflete a compra).
- Webhook com `status: 'approved'` assinado corretamente → resposta `200`.
- Após confirmação: `Payment.status` = `Confirmed`, `CreditOrder.status` = `Paid`.
- `CreditBalance.amount` = `priceCents` do pacote (saldo reflete a compra).
- Exatamente um `CreditMovement` do tipo `Credit`, `amount` = `priceCents`, `balanceAfter` = `priceCents`, `source` = `CreditOrder`. ✅

### 3. Três cenários de webhook cobertos

O novo `describe` contém três testes, cada um com seu `gatewayMock.buscarPagamento` configurado:

| Cenário | Status do gateway | Resultado esperado |
|---|---|---|
| APRO / aprovado | `approved` | `Paid`, saldo reflete compra, movimento de crédito |
| OTHE / recusado | `rejected` | `NotPaid`, saldo `null`, nenhum movimento |
| CONT / em análise | `pending` | permanece `AwaitingPayment`, saldo `null`, nenhum movimento |

Todos assinados com HMAC-SHA256 (`timingSafeEqual` no manifesto exigido) e `data.id` na query string. ✅

### 4. Máquina de estados em `docs/architecture.md`

A seção 13 "Máquina de estados do Pedido de Créditos (US12)" documenta:

- **Estados** (tabela): Aguardando pagamento / Em análise / Pago / Não pago / Estornado, com o enum persistido (`AwaitingPayment | Paid | NotPaid`) e a nota de que "Em análise" e "Estornado" são estações de negócio.
- **Transições permitidas**: `aguardando → pago`, `aguardando → em análise`, `em análise → pago`, `em análise → recusado`, `pago → estornado`, cada uma com os efeitos colaterais e o CA ao qual se vincula.
- **Transições proibidas**: listadas explicitamente (`pago → em análise`, `pago → aguardando`, `recusado → pago`, `aguardando → estornado`, `não pago → aguardando`), com a regra geral "qualquer transição não listada é proibida".
- **Idempotência** por `gatewayPaymentId` (CA6) e **decisão do status** pelo webhook assinado, nunca pelo navegador.

Atende ao requisito de documentação "máquina de estados no `architecture.md`, com transições proibidas". ✅

### 5. Execução dos testes

Comando: `cd apps/api && npx vitest run --config vitest.config.e2e.ts test/credits.e2e-spec.ts`

Resultado: **1 test file passed, 11 tests passed** (4.94s). Nenhuma falha. ✅

### 6. Apontamentos bloqueantes

Nenhum. Não há evidência de descumprimento de qualquer critério de aceitação vinculado à Tarefa 7 (CA7, três cenários de webhook, máquina de estados com transições proibidas, escopo restrito aos dois arquivos previstos).

---

**Declaração final: APROVADO.** Sem apontamentos bloqueantes. Não foi escrita nem alterada nenhuma linha de código; este parecer é somente-leitura e aponta exclusivamente conformidade.
