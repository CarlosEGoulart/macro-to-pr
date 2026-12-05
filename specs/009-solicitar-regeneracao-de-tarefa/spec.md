---
issue: 9
status: aprovada   # rascunho | aprovada
---

# US09 — Solicitar Regeneração de Tarefa

## O problema

O Desenvolvedor já consegue criar uma Demanda, gerar um Plano de Tarefas aprovado, iniciar a execução de uma Tarefa e obter um Resultado de execução. No entanto, quando o Resultado de execução de uma Tarefa é rejeitado pelo Desenvolvedor, não há como solicitar uma nova execução dessa mesma Tarefa. Sem isso, o trabalho planejado fica parado: o Desenvolver não consegue obter um novo resultado para aquela Tarefa sem criar uma Demanda ou Plano novo.

<!-- O mesmo texto da story no `docs/prd.md` (US09). Se divergir, o PRD é quem manda. -->

## A história

**Como** Desenvolvedor, **eu quero** solicitar uma nova Tentativa de execução para uma Tarefa cujo Resultado de execução foi rejeitado, **para que** uma nova tentativa possa produzir um novo resultado sem alterar o Plano de Tarefas.

<!-- O mesmo texto da story no `docs/prd.md`. Se divergir, o PRD é quem manda. -->

## Critérios de aceite

- [ ] **CA1 — Dado** que uma Tarefa possui um Resultado de execução rejeitado e tenho créditos suficientes, **quando** solicito a Regeneração, **então** uma nova Tentativa de execução é iniciada para essa Tarefa.
- [ ] **CA2 — Dado** que uma nova Tentativa é criada por Regeneração, **quando** consulto o histórico da Tarefa, **então** as Tentativas anteriores, seus Resultados, Revisões e decisões permanecem registrados e consultáveis.
- [ ] **CA3 — Dado** que a Tarefa não possui Resultado de execução rejeitado, **quando** solicito Regeneração, **então** a solicitação é impedida e sou informado do motivo.
- [ ] **CA4 — Dado** que não possuo créditos suficientes, **quando** solicito Regeneração, **então** a solicitação é impedida e sou informado de que meu saldo é insuficiente.
- [ ] **CA5 — Dado** que tento solicitar Regeneração para uma Tarefa pertencente a outro Desenvolvedor, **quando** realizo a ação, **então** ela é impedida e sou informado de que não tenho permissão.

<!-- O mesmo texto da story no `docs/prd.md`. Se divergir, o PRD é quem manda. -->

## Fora de escopo

- Criação de uma nova Demanda ou Plano de Tarefas a partir de uma Tarefa rejeitada.
- Alteração dos dados da Tarefa original (título, descrição, ordem) na Regeneração.
- Geração do Pull Request final da Demanda (US10 — Gerar Pull Request final da Demanda).
- Consulta de status/resultado de uma Tentativa após o início da execução (fica para outra história).

## Abandono no meio

O Desenvolvedor pode fechar a aba ou perder a conexão ao solicitar a Regeneração de uma Tarefa. Como a execução é assíncrona (a requisição apenas cria a Tentativa e retorna imediatamente; o processamento ocorre em background), o abandono do cliente não interrompe a execução. A nova Tentativa pode ficar em status `Executing` se nunca alcançar `CompletedWithResult` ou `Failed`. Para evitar Tentativas travadas indefinidamente, existe um mecanismo de timeout que marca a tentativa como falhada e reembolsa os créditos consumidos (`creditRefunded`). Se a sessão expirar, o Desenvolvedor se autentica novamente e pode consultar o estado da Tentativa posteriormente.

## Assume que

| Premissa | Issue que fecha |
| --- | --- |
| O Desenvolvedor já está autenticado com JWT (token válido). | Issue #3 (US01 — Acessar o Macro2PR com conta GitHub) |
| O Plano de Tarefas já foi aprovado (status `Approved`). | Issue #7 (US05 — Aprovar ou rejeitar Plano de Tarefas) |
| Os Pacotes de Créditos estão populados no banco via seed e o Desenvolvedor possui Saldo suficiente. | Issue #13 (US11 — Criar Pedido de Créditos) e Issue #14 (US12 — Pagar Pedido de Créditos e receber créditos) |
| A Tentativa de execução consome 1 crédito fixo por execução, debitado ao iniciar e reembolsado se falhar. | — |

## Depende de

- Issue #7 (US05 — Aprovar ou rejeitar Plano de Tarefas) — só é possível iniciar a execução de uma Tarefa cujo Plano esteja aprovado.
- Issue #13-US11 e Issue #14-US12 — o Saldo de créditos só existe se houver pagamentos confirmados que geraram `CreditBalance` e `CreditMovement`.

## Dúvidas em aberto

| # | Dúvida | Quem responde |
| --- | --- | --- |
