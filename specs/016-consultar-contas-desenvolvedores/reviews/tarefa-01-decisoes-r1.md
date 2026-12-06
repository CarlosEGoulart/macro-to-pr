# Decisões — Tarefa 1, rodada 1

| # | Apontamento (resumo) | Parecer | Decisão | Justificativa |
| --- | --- | --- | --- | --- |
| 1 | Identificador em português no DTO de resposta (`nome` em vez de `name`) — diverge do glossário do `architecture.md` (atributo `name` em inglês) | código | aceito | Diretiva do usuário: aceitar apontamentos e pedir correção. O glossário do `architecture.md` declara `name`; manter `nome` cria divergência no contrato da API e no front-end derivado. |

## Resultado da triagem

O apontamento foi **aceito**. Com apontamento aceito na rodada de revisão 1, o fluxo volta ao **Passo 2** com um **implementador novo** (não o anterior), transcrevendo **apenas o apontamento aceito**: renomear `nome` para `name` no `DeveloperDto` e no mapeamento do `developers.service.ts`.

Não se repete o tutor (rodada 1 já foi explicada).
