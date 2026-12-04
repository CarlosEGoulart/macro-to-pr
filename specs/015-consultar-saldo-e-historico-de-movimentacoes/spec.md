---
issue: 15
status: aprovada   # rascunho | aprovada
---

# US13 — Consultar Saldo e Histórico de Movimentações

## O problema

O Desenvolvedor já consegue criar Pedidos de créditos (US11) e pagá-los (US12), adicionando créditos ao Saldo. Também pode executar Tarefas (US06-US10), que consomem créditos. No entanto, não há como consultar o Saldo atual nem o histórico de movimentações de créditos — o Desenvolvedor não sabe quanto tem disponível nem por que seu Saldo mudou. Sem isso, não é possível planejar execuções nem conferir se os créditos foram creditados ou debitados corretamente.

## A história

**Como** Desenvolvedor, **eu quero** consultar meu Saldo atual e o histórico de movimentações de créditos, **para que** eu saiba quantos créditos tenho disponíveis e por quais motivos meu Saldo foi alterado.

<!-- O mesmo texto da story no `docs/prd.md` (US13). Se divergir, o PRD é quem manda. -->

## Critérios de aceite

- [x] **CA1 — Dado** que estou autenticado, **quando** consulto meu Saldo, **então** visualizo a quantidade atual de créditos disponíveis para uso.
- [x] **CA2 — Dado** que existem movimentações que alteraram meu Saldo, **quando** consulto o histórico, **então** consigo visualizar cada movimentação com sua origem, data, quantidade adicionada ou consumida e o Saldo resultante.
- [x] **CA3 — Dado** que uma compra de créditos foi confirmada, **quando** consulto o histórico, **então** encontro uma movimentação de entrada associada ao Pedido de créditos correspondente.
- [x] **CA4 — Dado** que uma execução consumiu créditos conforme a política vigente, **quando** consulto o histórico, **então** encontro uma movimentação de saída associada à respectiva Tarefa ou Tentativa de execução.
- [x] **CA5 — Dado** que ainda não houve nenhuma movimentação de créditos na minha conta, **quando** consulto o histórico, **então** visualizo meu Saldo atual e sou informado de que ainda não existem movimentações registradas.
- [x] **CA6 — Dado** que tento consultar o Saldo ou histórico pertencente a outro Desenvolvedor, **quando** realizo a ação, **então** o acesso é impedido e sou informado de que não tenho permissão.

## Fora de escopo

- Cadastro, edição ou exclusão de Pacotes de créditos pelo Admin (os pacotes vêm do seed, US11).
- Execução de Tarefas, Revisão de resultado e Geração de Pull Request final (US06-US10) — o consumo de créditos acontece ali, mas a consulta do resultado é de outra história.
- Criação, pagamento e consulta de Pedidos de créditos (US11-US12) — apenas leitura do Saldo e histórico.

## Abandono no meio

O Desenvolvedor pode fechar a aba ou perder a conexão ao consultar o Saldo ou o histórico. Como a consulta é síncrona e ocorre sob autenticação JWT, a resposta volta imediatamente com o estado atual do Saldo e das movimentações registradas até aquele momento. Não há processamento assíncrono nem estado mutável sendo alterado durante a consulta — apenas leitura. Se a sessão expirar, o Desenvolvedor se autentica novamente e retoma a consulta normalmente.

## Assume que

| Premissa | Issue que fecha |
| --- | --- |
| O Desenvolvedor já está autenticado com JWT (token válido). | Issue #3 (US01 — Acessar o Macro2PR com conta GitHub) |
| Os Pacotes de Créditos estão populados no banco via seed. | Issue #13 (US11 — Criar Pedido de Créditos) |
| O Saldo e as movimentações de créditos são persistidos no banco (`CreditBalance`, `CreditMovement`). | Issue #14 (US12 — Pagar Pedido de Créditos e receber créditos) |

## Depende de

Issue #14 (US12 — Pagar Pedido de Créditos e receber créditos) — o Saldo só existe se houver pagamentos confirmados que geraram `CreditBalance` e `CreditMovement`.

## Dúvidas em aberto

<!-- 🚪 Esta seção precisa estar VAZIA antes de você aprovar. -->

| # | Dúvida | Quem responde |
| --- | --- | --- |
| | | |
