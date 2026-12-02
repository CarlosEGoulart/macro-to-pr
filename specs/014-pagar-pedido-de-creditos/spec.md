---
issue: 14
status: aprovada   # rascunho | aprovada
---

# US12 — Pagar Pedido de Créditos e receber créditos

## O problema

O Desenvolvedor já consegue criar um Pedido de créditos (US11) em status `Aguardando pagamento`, mas não há como confirmar o pagamento nem receber os créditos no Saldo. Sem isso, não é possível usar os créditos para executar Tarefas (RN04 exige crédito disponível antes de cada Tentativa). O Desenvolvedor precisa realizar o pagamento de um Pedido de créditos e ter os créditos adicionados ao Saldo somente após a confirmação confiável do meio de pagamento.

## A história

**Como** Desenvolvedor, **eu quero** realizar o pagamento de um Pedido de créditos, **para que** os créditos adquiridos sejam adicionados ao meu Saldo somente após a confirmação do pagamento.

<!-- O mesmo texto da story no `docs/prd.md` (US12). Se divergir, o PRD é quem manda. -->

## Critérios de aceite

- [ ] **CA1 — Dado** que possuo um Pedido de créditos aguardando pagamento, **quando** o pagamento é confirmado pelo meio de pagamento (webhook do Mercado Pago), **então** o Pedido passa a ser considerado pago e a quantidade correspondente de créditos é adicionada ao meu Saldo.
- [ ] **CA2 — Dado** que retorno ao Macro2PR após realizar o pagamento, **quando** a confirmação do meio de pagamento ainda não foi recebida, **então** os créditos ainda não são adicionados ao meu Saldo e o Pedido permanece em `Aguardando pagamento` até que a confirmação seja conhecida.
- [ ] **CA3 — Dado** que retorno ao Macro2PR após a etapa externa de pagamento e minha sessão expirou, **quando** tento retomar o Pedido, **então** preciso me autenticar novamente antes de consultar o Pedido original e seu estado atual, sem repetir o pagamento nem liberar créditos sem confirmação.
- [ ] **CA4 — Dado** que uma confirmação de pagamento é inválida ou não pode ser considerada confiável (assinatura não confere), **quando** ela é recebida, **então** o Pedido não é considerado pago e nenhum crédito é adicionado ao meu Saldo.
- [ ] **CA5 — Dado** que o pagamento não é aprovado ou deixa de poder ser concluído, **quando** essa situação é conhecida pelo Macro2PR, **então** nenhum crédito é adicionado ao meu Saldo e consigo identificar que o Pedido não foi pago (estado `Não pago`).
- [ ] **CA6 — Dado** que a mesma confirmação de pagamento é recebida mais de uma vez, **quando** ela é processada novamente, **então** os créditos daquele Pedido não são adicionados uma segunda vez (idempotência via `gatewayPaymentId`).
- [ ] **CA7 — Dado** que um pagamento foi confirmado e os créditos foram adicionados, **quando** consulto meu Saldo, **então** a quantidade disponível reflete a compra realizada.

## Fora de escopo

- Tela própria de checkout/pagamento (a etapa externa de pagamento acontece fora do Macro2PR, no Mercado Pago).
- Cadastro e edição de Pacotes de créditos pelo Admin (os pacotes vêm do seed, US11).
- Execução de Tarefas, Revisão de resultado e Geração de Pull Request final (US06-US10).
- Tela de consulta de Saldo e histórico de movimentações (US13) — CA7 apenas verifica que o Saldo foi atualizado corretamente.

## Abandono no meio

O Desenvolvedor pode fechar a aba ou perder a conexão ao seguir para a etapa externa de pagamento. Como a confirmação chega de forma assíncrona via webhook do Mercado Pago, o Pedido permanece em `Aguardando pagamento` até que o webhook seja processado. Se o Desenvolvedor retornar antes da confirmação, o Pedido continua aguardando (CA2). Se a sessão tiver expirado, ele se autentica novamente e, em seguida, retoma o Pedido automaticamente (CA3). Se o abandono acontecer depois do Pedido criado, nenhum crédito é liberado e o pagamento não é repetido automaticamente — o Desenvolvedor consulta o Pedido original pelo histórico e vê o estado atual (`Aguardando pagamento`, `Pago` ou `Não pago`), sem repetir o pagamento nem liberar créditos sem confirmação confiável (RN09, nó vermelho da Jornada 1 em `docs/user-flows.md`).

## Assume que

| Premissa | Issue que fecha |
| --- | --- |
| O Desenvolvedor já está autenticado com JWT (token válido). | Issue #3 (US01 — Acessar o Macro2PR com conta GitHub) |
| O Pedido de créditos já foi criado (US11) e está em `Aguardando pagamento`. | Issue #13 (US11 — Criar Pedido de Créditos) |
| Os Pacotes de Créditos estão populados no banco via seed. | Issue #13 (US11 — Criar Pedido de Créditos) |

## Depende de

Issue #13 (US11 — Criar Pedido de Créditos) — o Pedido só pode ser pago se já existir um `CreditOrder` em `Aguardando pagamento` vinculado ao Desenvolvedor autenticado.

## Dúvidas em aberto

<!-- 🚪 Esta seção precisa estar VAZIA antes de você aprovar. -->

| # | Dúvida | Quem responde |
| --- | --- | --- |
