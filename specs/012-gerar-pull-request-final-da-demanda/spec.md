---
issue: 12
status: aprovada   # rascunho | aprovada
---

# US10 — Gerar Pull Request final da Demanda

## O problema

O Desenvolvedor já consegue criar uma Demanda, gerar um Plano de Tarefas aprovado, iniciar a execução das Tarefas, acompanhar os Resultados e aprová-los ou rejeitá-los. No entanto, quando todas as Tarefas do Plano aprovado possuem seus Resultados de execução aceitos, não há como gerar o Pull Request final que agregue as alterações aprovadas para integração no Repositório associado ao Projeto. Sem isso, o trabalho aprovado fica preso na plataforma: o Desenvolvedor não consegue submeter a alteração completa da Demanda para revisão e integração no código.

<!-- O mesmo texto da story no `docs/prd.md` (US10). Se divergir, o PRD é quem manda. -->

## A história

**Como** Desenvolvedor, **eu quero** gerar um Pull Request final no Repositório associado ao Projeto depois que todas as Tarefas do Plano aprovado tiverem seus Resultados de execução aprovados, **para que** a alteração completa da Demanda possa ser submetida à integração no código.

<!-- O mesmo texto da story no `docs/prd.md`. Se divergir, o PRD é quem manda. -->

## Critérios de aceite

- [ ] **CA1 — Dado** que todas as Tarefas do Plano aprovado de uma Demanda possuem Resultados de execução aprovados, **quando** solicito a geração do Pull Request, **então** é criado um Pull Request no Repositório associado contendo o conjunto das alterações aprovadas da Demanda (o diff da última tentativa aprovada de cada Tarefa, agregado em ordem do Plano).
- [ ] **CA2 — Dado** que pelo menos uma Tarefa do Plano aprovado ainda não possui Resultado de execução aprovado, **quando** tento gerar o Pull Request, **então** a geração é impedida e sou informado quais Tarefas ainda impedem a conclusão da Demanda.
- [ ] **CA3 — Dado** que o Pull Request foi criado com sucesso, **quando** consulto a Demanda, **então** consigo acessar a referência do Pull Request correspondente.
- [ ] **CA4 — Dado** que já existe um Pull Request final para aquela Demanda, **quando** solicito novamente sua geração, **então** um segundo Pull Request não é criado e sou direcionado ao Pull Request já existente.
- [ ] **CA5 — Dado** que todas as Tarefas estão aprovadas, mas o Pull Request não pode ser criado por indisponibilidade ou falta de acesso ao Repositório, **quando** a tentativa de criação falha, **então** nenhum trabalho aprovado é perdido e posso tentar novamente após o impedimento ser resolvido (estado de falha persistido na Demanda).
- [ ] **CA6 — Dado** que tento gerar o Pull Request de uma Demanda pertencente a outro Desenvolvedor, **quando** realizo a ação, **então** ela é impedida e sou informado de que não tenho permissão.

<!-- Todo caso de abandono da seção abaixo precisa reaparecer aqui como critério. -->

## Fora de escopo

- Criação, alteração ou exclusão de Demanda, Plano de Tarefas ou Tarefas (outras histórias).
- Aprovação ou rejeição de Resultado de execução (US08 — Issue #10).
- Alteração manual do estado de um pagamento.
- Geração de Pull Request de Demanda pertencente a outro Desenvolvedor (impedido por CA6).
- Consulta de status/resultado de uma Tentativa de execução após o início (outra história).

## Abandono no meio

O Desenvolvedor pode fechar a aba ou perder a conexão durante a geração do Pull Request. Como a criação do Pull Request no Repositório GitHub externo é uma operação remota, a falha de rede não deve perder o trabalho aprovado: a tentativa falhada fica registrada como estado de falha na Demanda (CA5), permitindo que o Desenvolvedor tente novamente após o impedimento ser resolvido, sem reexecutar as Tarefas nem duplicar o Pull Request. Se a sessão expirar, o Desenvolvedor se autentica novamente e pode consultar o estado da Demanda e a referência do Pull Request já existente (CA3/CA4).

## Assume que

| Premissa | Issue que fecha |
| --- | --- |
| O Desenvolvedor já está autenticado com JWT (token válido) e vinculou sua Conta GitHub. | Issue #3 (US01 — Acessar o Macro2PR com conta GitHub) |
| O Plano de Tarefas já foi aprovado (status `Approved`). | Issue #7 (US05 — Aprovar ou rejeitar Plano de Tarefas) |
| As Tarefas do Plano possuem Resultados de execução aprovados. | Issue #10 (US08 — Aprovar ou rejeitar Resultado de execução) |
| O Projeto possui um Repositório Git associado, acessível pela Conta GitHub do Desenvolvedor. | Issue #4 (US03 — Criar Projeto) |
| Cada Tarefa aprovada contribui com o diff da última tentativa de execução aprovada, agregado em ordem do Plano. | — (decisão de produto, resposta do usuário) |
| A criação do Pull Request usa o token da Conta GitHub do Desenvolvedor. | Issue #3 (US01) |

## Depende de

- Issue #10 (US08 — Aprovar ou rejeitar Resultado de execução) — só é possível gerar o Pull Request final quando todas as Tarefas do Plano aprovado possuem Resultados aprovados.
- Issue #7 (US05 — Aprovar ou rejeitar Plano de Tarefas) — o Plano precisa estar aprovado para que as Tarefas sejam executáveis.
- Issue #3 (US01 — Acessar o Macro2PR com conta GitHub) — desenvolvedor autenticado e com Conta GitHub vinculada para criar o Pull Request no Repositório externo.

## Dúvidas em aberto

| # | Dúvida | Quem responde |
| --- | --- | --- |
