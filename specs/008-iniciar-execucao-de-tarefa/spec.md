---
issue: 8
status: rascunho   # rascunho | aprovada
---

# US06 — Iniciar execução de Tarefa

## O problema

O Desenvolvedor já consegue criar um Projeto (US02), uma Demanda (US03) e gerar um Plano de Tarefas aprovado (US04-US05), além de comprar créditos (US11-US12). No entanto, não há como iniciar a execução efetiva de uma Tarefa pertencente a esse Plano. Sem isso, o trabalho planejado nunca é realizado, não produz resultado e não pode ser revisado nem aprovado — o ciclo do crédito (criar pedido → pagar → executar → revisar → aprovar) fica incompleto.

## A história

**Como** Desenvolvedor, **eu quero** iniciar a execução de uma Tarefa pertencente a um Plano de Tarefas aprovado, **para que** o trabalho planejado seja realizado e produza um resultado que possa ser revisado.

<!-- O mesmo texto da story no `docs/prd.md` (US06). Se divergir, o PRD é quem manda. -->

## Critérios de aceite

- [ ] **CA1 — Dado** que uma Tarefa pertence a um Plano de Tarefas aprovado, suas dependências necessárias foram atendidas e possuo créditos suficientes para a execução, **quando** solicito sua execução, **então** uma nova Tentativa de execução é iniciada para essa Tarefa.
- [ ] **CA2 — Dado** que uma Tarefa pertence a um Plano que não foi aprovado, **quando** solicito sua execução, **então** a execução é impedida e sou informado do motivo.
- [ ] **CA3 — Dado** que uma Tarefa possui dependências ainda não atendidas, **quando** solicito sua execução, **então** a execução é impedida e sou informado quais dependências impedem seu início.
- [ ] **CA4 — Dado** que não possuo créditos suficientes para iniciar a execução, **quando** solicito a ação, **então** ela é impedida e sou informado de que meu saldo é insuficiente.
- [ ] **CA5 — Dado** que uma Tentativa de execução termina produzindo um Resultado de execução, **quando** a tentativa é finalizada, **então** o resultado fica disponível para Revisão antes de qualquer Aprovação de resultado.
- [ ] **CA6 — Dado** que uma Tentativa de execução não consegue produzir um resultado por uma falha, **quando** ela termina, **então** a falha fica registrada e nenhum resultado é encaminhado para aprovação.

## Fora de escopo

- Revisão do Resultado de execução (US07 — Obter Revisão independente do Resultado de execução).
- Aprovação ou rejeição do Resultado de execução (US08 — Aprovar ou rejeitar Resultado de execução).
- Regeneração de Tarefa (US09 — Solicitar Regeneração de Tarefa).
- Geração do Pull Request final da Demanda (US10 — Gerar Pull Request final da Demanda).
- Consulta de status/resultado de uma Tentativa após o início da execução (fica para outra história).

## Abandono no meio

O Desenvolvedor pode fechar a aba ou perder a conexão ao solicitar a execução de uma Tarefa. Como a execução é assíncrona (a requisição apenas cria a Tentativa e retorna imediatamente; o processamento ocorre em background), o abandono do cliente não interrompe a execução. A Tentativa pode ficar em status `Executing` se nunca alcançar `CompletedWithResult` ou `Failed`. Para evitar Tentativas travadas indefinidamente, existe um mecanismo de timeout que marca a tentativa como falhada e reembolsa os créditos consumidos (`creditRefunded`). Se a sessão expirar, o Desenvolvedor se autentica novamente e pode consultar o estado da Tentativa posteriormente.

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
|---|--------|---|
| | | |
