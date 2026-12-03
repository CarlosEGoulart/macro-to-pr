# Parecer de Conformidade — Tarefa 6 (Rodada 1)

**Veredito:** APROVADO

## Critérios verificados

| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA2 — confirmação ainda não recebida → `Aguardando pagamento`, saldo inalterado | atendido | `apps/web/src/features/credits/CreditOrderStatus.tsx` (exibe "Aguardando pagamento" e aviso de que nenhum crédito foi adicionado ao Saldo; não consulta nem altera saldo); `CreditOrderStatus.test.tsx` (asserts "Aguardando pagamento" e ausência de "saldo disponível") |
| CA3 — sessão expirada (401 de `GET /pagamentos/configuracao`) → redireciona login; retoma o Pedido automaticamente, sem repetir pagamento | atendido | `apps/web/src/shared/api/pagamentos.ts` (`obterPublicKey`: em 401, remove o token e faz `window.location.href = '/login'`); `CreditOrderStatus.tsx` (`loadConfig` chama `obterPublicKey`; `loadOrder` consulta o Pedido com token válido; nenhum `POST /credit-orders/:id/pagamento` é disparado na tela de status); `CreditOrderStatus.test.tsx` (redireciona para `/login` e limpa token em 401; carrega Pedido com token válido) |
| CA5 — notificação "Não pago" quando Pedido está em `NotPaid`; nenhum crédito adicionado | atendido | `CreditOrderStatus.tsx` (renderiza `data-testid="notification-not-paid"` quando `isNotPaid`; nenhuma exibição de saldo disponível); `CreditOrderStatus.test.tsx` |
| Requisito de entrega — valor nunca vem do navegador; front envia apenas `token`, `payment_method_id`, `identificação` | atendido | `CardPaymentBrick.tsx` (`onSubmit` monta body apenas com `token`, `payment_method_id`, `identification`; `amount: 0` só para exibição no brick); `CardPaymentBrick.test.tsx` (asserts `amount` e `transaction_amount` indefinidos) |
| Requisito de entrega — Card Payment Brick carrega SDK do CDN do Mercado Pago (não copiado para o projeto) | atendido | `CardPaymentBrick.tsx` (`MP_SDK_URL = 'https://sdk.mercadopago.com/js/v2'`, `<script>` injetado no `<head>`) |

## Apontamentos

Nenhum apontamento bloqueante.

**Execução dos testes:**
`cd apps/web && npx vitest run src/features/credits/CreditOrderStatus.test.tsx src/features/credits/CardPaymentBrick.test.tsx` → 2 arquivos, 9 testes, todos passaram.

**Terminologia:** os status `AwaitingPayment|Paid|NotPaid` coincidem com `docs/architecture.md` (linhas 135 e 238); a exibição em português (`Aguardando pagamento` / `Pago` / `Não pago`) segue o `spec.md`.

Declaro **APROVADO**. Não editei nem corrigi nada no trabalho do implementador.
