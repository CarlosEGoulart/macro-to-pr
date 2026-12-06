# Parecer de Conformidade — Tarefa 7

**Veredito:** APONTAMENTOS

## Critérios verificados

| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA1 — Todas as tarefas aprovadas → PR criado no repositório | atendido | `apps/web/src/features/demands/DemandDetail.tsx` (aba Pull Request, `handleGerarPrFinal`); `apps/web/src/features/auth/apiService.ts` (`gerarPullRequestFinal`); `apps/web/src/features/demands/DemandDetail.test.tsx` (CA1); `apps/web/src/features/auth/apiService.test.ts` (sucesso CA1/CA3) |
| CA2 — Tarefa sem resultado aprovado → impedido, lista impedidoras | atendido | `apps/web/src/features/demands/DemandDetail.tsx` (catch 400 "tarefas sem resultado"); `apps/web/src/features/auth/apiService.ts` (ApiError 400); `apps/web/src/features/demands/DemandDetail.test.tsx` (CA2); `apps/web/src/features/auth/apiService.test.ts` (CA2) |
| CA3 — PR criado → referência acessível na consulta da demanda | atendido | `apps/web/src/features/demands/DemandDetail.tsx` (bloco "Pull Request já gerado" com `githubPrNumber`/`githubPrUrl`); `apps/web/src/features/auth/apiService.ts` (retorna dados); `apps/web/src/features/demands/DemandDetail.test.tsx` (CA3); `apps/web/src/features/auth/apiService.test.ts` (CA1/CA3) |
| CA4 — PR já existe → não cria segundo, direciona ao existente | não atendido (teste em falta) | Implementação presente em `apps/web/src/features/demands/DemandDetail.tsx` (condicional `!demand.githubPrNumber` oculta o botão; bloco de PR existente), mas **não há teste de frontend** que valide esse comportamento. Nenhum teste em `DemandDetail.test.tsx` nem em `apiService.test.ts` cobre CA4. |
| CA5 — Falha do repositório → nenhum trabalho perdido, estado de falha persistido, retry | atendido | `apps/web/src/features/demands/DemandDetail.tsx` (bloco "Estado de falha persistido" com `prFailureReason` e botão "Tentar novamente"); `apps/web/src/features/auth/apiService.test.ts` (CA5, failureReason 400) |
| CA6 — Demanda de outro desenvolvedor → impedido, sem permissão | atendido | `apps/web/src/features/demands/DemandDetail.tsx` (catch 403, mensagem de permissão); `apps/web/src/features/auth/apiService.ts` (ApiError 403); `apps/web/src/features/demands/DemandDetail.test.tsx` (CA6); `apps/web/src/features/auth/apiService.test.ts` (CA6) |

| Correção do plan.md | Situação | Onde |
| --- | --- | --- |
| 1. Sidebar — `to`/`matchPath` em todos os itens | atendido | `apps/web/src/features/layout/Sidebar.tsx` (adicionado `to`/`matchPath` a Detalhe da Demanda, Revisão de Resultados, Créditos & Faturamento, Contas de Desenvolvedores); `apps/web/src/features/layout/Sidebar.test.tsx` (todos os itens têm `to`/`matchPath`, navegação funciona, destaque de rota ativa) |
| 2. ProjectsSelect — demanda criada aparece na listagem | atendido | `apps/web/src/features/projects/ProjectsSelect.tsx` (listener `demand-created`); `apps/web/src/features/demands/CreateDemandModal.tsx` (dispatch `demand-created` após criar); `apps/web/src/features/projects/ProjectsSelect.test.tsx` (dois testes: após criar demanda ela aparece; exibe demandas via prop) |
| 3. DemandDetail + App.tsx — carregamento de tarefas/planos/PR, aba Pull Request ativada | atendido | `apps/web/src/features/demands/DemandDetail.tsx` (campos `githubPrNumber`/`githubPrUrl`/`prFailureReason`, aba Pull Request completa, `handleGerarPrFinal`); `apps/web/src/features/demands/DemandDetail.test.tsx` (testes da aba PR) |
| 4. RevisaoResultado.tsx (NOVO) — rota + tela Figma nó 163-2686 | atendido | `apps/web/src/features/demands/RevisaoResultado.tsx` (novo); `App.tsx` (rota `/revisao-resultado`); `apps/web/src/features/demands/RevisaoResultado.test.tsx` (testes: voltar, header, separação de papéis, diff, aprovar/rejeitar, histórico) |
| 5. CreditosFaturamento.tsx (NOVO) — rota + tela Figma nó 163-2689 | atendido | `apps/web/src/features/credits/CreditosFaturamento.tsx` (novo); `App.tsx` (rota `/creditos-faturamento`); `apps/web/src/features/credits/CreditosFaturamento.test.tsx` (testes: saldo, pedido, botão continuar, histórico, status sem amarelo) |
| 6. Geração de PR final (CA1–CA6) | atendido (integrado) | Integrado em `DemandDetail.tsx` (conforme plan.md permite: "NOVO, ou integrado ao DemandDetail"); `apiService.ts` (`gerarPullRequestFinal`) |

| Acessibilidade | Situação | Onde |
| --- | --- | --- |
| Contraste, teclado, leitor de tela, labels claros (tokens modo claro) | atendido (básico) | `role="link"`, `role="button"`, `aria-hidden="true"`, `role="heading"`; design tokens modo claro (`primaria: #6164F1`, `sucesso: #16A34A`, `perigo: #DC2626`, `texto: #111827`) em `Sidebar.tsx`, `RevisaoResultado.tsx`, `CreditosFaturamento.tsx`, `DemandDetail.tsx` |

| Testes | Situação | Onde |
| --- | --- | --- |
| Teste para cada nova tela/correção | atendido | `Sidebar.test.tsx` (NOVO), `ProjectsSelect.test.tsx` (atualizado), `DemandDetail.test.tsx` (atualizado), `RevisaoResultado.test.tsx` (NOVO), `CreditosFaturamento.test.tsx` (NOVO), `apiService.test.ts` (atualizado) |
| Teste que chama POST /demandas/:id/gerar-pr e valida resposta + estado da UI | atendido | `apps/web/src/features/auth/apiService.test.ts` (testes de serviço) e `apps/web/src/features/demands/DemandDetail.test.tsx` (testes de componente) |
| Regressão (funcionalidade existente) | não regressou | 13 arquivos de teste, 113 testes, todos passando (`npx vitest run`) |

## Apontamentos

1. **CA4 não possui teste de frontend** — `apps/web/src/features/demands/DemandDetail.test.tsx` e `apps/web/src/features/auth/apiService.test.ts` não contêm qualquer teste que valide o comportamento de idempotência do CA4 (quando `githubPrNumber` já está preenchido, o botão "Gerar Pull Request Final" não deve ser exibido e a referência do PR existente deve ser mostrada). A lógica de interface está presente em `DemandDetail.tsx` (condicional `!demand.githubPrNumber && !demand.prFailureReason` e bloco "Pull Request já gerado"), mas sem cobertura de teste o critério não pode ser considerado comprovado na camada do front-end.
   - Critério violado: spec.md, CA4 (linha 25: "um segundo Pull Request não é criado e sou direcionado ao Pull Request já existente").
   - Evidência: diff de `DemandDetail.test.tsx` adiciona testes para CA1, CA2, CA3, CA6, mas nenhum para CA4; diff de `apiService.test.ts` adiciona testes para CA1/CA3, CA2, CA5, CA6, mas nenhum para CA4.

2. **Rota `/revisao-resultado` em `App.tsx` passa `demandId=""` e `taskId=""` vazios** — `apps/web/src/App.tsx` define `<Route path="/revisao-resultado" element={<RevisaoResultado demandId="" taskId="" />} />`. Quando o usuário navega pela sidebar para `/revisao-resultado`, o componente recebe IDs vazios e não consegue carregar a demanda nem a tarefa da API (`getDemandById`/`getPlans` não são chamados com IDs válidos). Isso impede o funcionamento real da tela de Revisão de Resultado acessada via navegação.
   - Critério violado: spec.md, "O sistema deve seguir exatamente o design do Figma" e plan.md item 4 (criar rota + tela RevisaoResultado.tsx).
   - Evidência: diff de `App.tsx`, linha da rota `/revisao-resultado`.

3. **Verificação visual do Figma não pôde ser realizada** — O código afirma seguir os nós 163-2683, 163-2686 e 163-2689 (comentários nos arquivos `RevisaoResultado.tsx` e `CreditosFaturamento.tsx`), mas não há acesso ao arquivo Figma (`fileKey edq6lzgx0DPXApm2WZLpxT`) para confirmação de layout, posição, tamanhos e cores exatos.
   - Critério violado: spec.md, "O sistema deve seguir exatamente o design do Figma: layout, posição dos elementos, tamanhos, cores, funções e fluxo."
   - Evidência: comentários nos arquivos novos afirmam fidelidade ao Figma, mas não há artefato de validação visual no diff.

Sem outros apontamentos. A implementação cobre CA1, CA2, CA3, CA5, CA6 com teste, e as seis correções do plan.md com teste. A regressão não ocorreu (113 testes passando). O veredito é APONTAMENTOS em razão do teste em falta para CA4 no front-end e do problema de IDs vazios na rota de Revisão de Resultado.
