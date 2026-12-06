# Decisões — Tarefa 7, rodada 1

| # | Apontamento (resumo) | Parecer | Decisão | Justificativa |
| --- | --- | --- | --- | --- |
| 1 | Identificadores em português (`RevisaoResultado`, `CreditosFaturamento`, `handleGerarPrFinal`, `gerarPrLoading`, `gerarPullRequestFinal`, test IDs em PT) — viola "Nomes em inglês" | código | aceito | Diretiva do usuário: aceitar apontamentos e pedir correção. Código-base usa inglês para identificadores. |
| 2 | Links "Voltar ao Workspace" sem `href` não são focáveis por teclado | código | aceito | Diretiva do usuário: aceitar apontamentos e pedir correção. Acessibilidade teclado é requisito do plano. |
| 3 | Tabs sem navegação por teclado nem ARIA completo (sem `tablist`, `aria-controls`, setas) | código | aceito | Diretiva do usuário: aceitar apontamentos e pedir correção. Acessibilidade teclado/leitor de tela é requisito do plano. |
| 4 | Novas rotas (`/revisao-resultado`, `/creditos-faturamento`) renderizadas sem Sidebar/layout | código | aceito | Diretiva do usuário: aceitar apontamentos e pedir correção. Sidebar deve estar disponível nas telas autenticadas. |
| 5 | Rota `/revisao-resultado` recebe `demandId=""` e `taskId=""` vazios, sem segmento dinâmico | código + conformidade | aceito | Diretiva do usuário: aceitar apontamentos e pedir correção. Rota não cumpre função de exibir revisão de tarefa concreta. |
| 6 | Variável não utilizada `isPending` em DemandDetail (código morto) | código | aceito | Diretiva do usuário: aceitar apontamentos e pedir correção. Código morto polui o componente. |
| 7 | CA4 não possui teste de frontend (idempotência de PR existente) | conformidade | aceito | Diretiva do usuário: aceitar apontamentos e pedir correção. CA4 não pode ser considerado comprovado sem teste. |
| 8 | Verificação visual do Figma não pôde ser realizada | conformidade | aceito | Diretiva do usuário: aceitar apontamentos e pedir correção. Spec exige seguir exatamente o design do Figma. |

## Resultado da triagem

Todos os 9 apontamentos foram **aceitos**. Com apontamentos aceitos na rodada de revisão 1, o fluxo volta ao **Passo 2** com um **implementador novo** (não o anterior), transcrevendo **apenas os apontamentos aceitos**. Não se repete o tutor (rodada 1 já foi explicada).
