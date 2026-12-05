---
issue: 10
status: rascunho   # rascunho | aprovada
---

# US08 — Aprovar ou rejeitar Resultado de execução

## O problema

O Desenvolvedor já consegue criar uma Demanda, gerar um Plano de Tarefas aprovado, iniciar a execução de uma Tarefa e obter um Resultado de execução. No entanto, quando o Resultado de execução de uma Tarefa é produzido e submetido a Revisão, não há como o Desenvolvedor decidir se aceita ou rejeita aquele Resultado. Sem isso, o trabalho executado fica parado: o Desenvolvedor não consegue concluir a Tarefa para fins do Plano de Tarefas nem desbloquear Tarefas dependentes, e tampouco pode solicitar uma nova tentativa via Regeneração quando o Resultado for rejeitado.

<!-- O mesmo texto da story no `docs/prd.md` (US08). Se divergir, o PRD é quem manda. -->

## A história

**Como** Desenvolvedor, **eu quero** aprovar ou rejeitar o Resultado de execução após a Revisão, **para que** eu decida se o trabalho realizado pode ser aceito ou se precisa de uma nova tentativa.

<!-- O mesmo texto da story no `docs/prd.md`. Se divergir, o PRD é quem manda. -->

## Critérios de aceite

- [ ] **CA1 — Dado** que existe um Resultado de execução com Revisão concluída, **quando** aprovo o resultado, **então** ele é aceito e a Tarefa passa a ser considerada concluída para fins do Plano de Tarefas.
- [ ] **CA2 — Dado** que uma Tarefa aprovada era dependência de outras Tarefas, **quando** seu Resultado de execução é aprovado, **então** as Tarefas dependentes que não possuam outras dependências pendentes passam a ficar aptas a seguir para execução.
- [ ] **CA3 — Dado** que rejeito o Resultado de execução e informo o motivo, **quando** confirmo a rejeição, **então** o resultado não é aceito e a Tarefa fica apta a receber uma nova Tentativa de execução por meio de Regeneração.
- [ ] **CA4 — Dado** que tento aprovar ou rejeitar um Resultado de execução pertencente a outro Desenvolvedor, **quando** realizo a ação, **então** ela é impedida e sou informado de que não tenho permissão.

<!-- O mesmo texto da story no `docs/prd.md`. Se divergir, o PRD é quem manda. -->

## Fora de escopo

- Geração do Pull Request final da Demanda (US10 — Gerar Pull Request final da Demanda).
- Consulta de status/resultado de uma Tentativa após o início da execução (fica para outra história).
- Alteração manual do estado de um pagamento.
- Aprovação ou rejeição de Plano de Tarefas (US05 — US05 já cobre isso).

## Abandono no meio

O Desenvolvedor pode fechar a aba ou perder a conexão ao aprovar ou rejeitar um Resultado de execução. Como a decisão do Desenvolvedor é registrada de forma síncrona na requisição (atualiza os campos `decision`, `decisionReason` e `decidedAt` do `ExecutionResult`), o abandono do cliente após o envio da requisição não interrompe a persistência da decisão. Se a sessão expirar antes de enviar, o Desenvolvedor se autentica novamente e pode consultar o estado da Tentativa e do Resultado posteriormente.

## Assume que

| Premissa | Issue que fecha |
| --- | --- |
| O Desenvolvedor já está autenticado com JWT (token válido). | Issue #3 (US01 — Acessar o Macro2PR com conta GitHub) |
| O Plano de Tarefas já foi aprovado (status `Approved`). | Issue #7 (US05 — Aprovar ou rejeitar Plano de Tarefas) |
| A Tarefa já foi executada e possui um Resultado de execução com Revisão concluída. | Issue #6 (US06 — Iniciar execução de Tarefa) e Issue #7 (US07 — Obter Revisão independente do Resultado de execução) |
| O Desenvolvedor possui saldo de créditos suficiente para eventuais novas execuções via Regeneração. | Issue #13 (US11 — Criar Pedido de Créditos) e Issue #14 (US12 — Pagar Pedido de Créditos e receber créditos) |

## Depende de

- Issue #7 (US05 — Aprovar ou rejeitar Plano de Tarefas) — só é possível aprovar/rejeitar Resultado de uma Tarefa cujo Plano esteja aprovado.
- Issue #6 (US06 — Iniciar execução de Tarefa) — só existe Resultado de execução se houver uma Tentativa concluída.
- Issue #7 (US07 — Obter Revisão independente do Resultado de execução) — a aprovação/rejeição do Desenvolvedor só ocorre após a Revisão independente.

## Dúvidas em aberto

| # | Dúvida | Quem responde |
| --- | --- | --- |
