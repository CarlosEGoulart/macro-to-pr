# Parecer de Código — Tarefa 7

**Veredito:** APONTAMENTOS

## Contexto

Revisão estática do diff entre `3f5c4289` e o working tree, limitada aos arquivos da Tarefa 7 (frontend US10), contra `docs/architecture.md` e o plano da tarefa. Não foi possível executar `npx vitest run` (shell com permissão negada nesta sessão); a avaliação é feita por leitura direta do código e dos arquivos de teste.

Arquivos tocados no diff:
- `apps/web/src/App.tsx` (rotas + AuthLayout com Sidebar)
- `apps/web/src/features/layout/Sidebar.tsx` + `Sidebar.test.tsx`
- `apps/web/src/features/projects/ProjectsSelect.tsx` + `ProjectsSelect.test.tsx`
- `apps/web/src/features/demands/DemandDetail.tsx` + `DemandDetail.test.tsx`
- `apps/web/src/features/demands/ReviewResult.tsx` + `ReviewResult.test.tsx` (NOVO, renomeado de RevisaoResultado)
- `apps/web/src/features/credits/CreditsBilling.tsx` + `CreditsBilling.test.tsx` (NOVO, renomeado de CreditosFaturamento)
- `apps/web/src/features/auth/apiService.ts` + `apiService.test.ts`
- `apps/web/src/features/demands/CreateDemandModal.tsx`

## Apontamentos (bloquam a aprovação)

### 1. Verificação visual do Figma contra notas do vault — não realizada

A plan.md da Tarefa 7 referencia notas do vault (`Figma-Referencias/`, `03-Detalhe-da-Demanda.md`, `04-Revisao-de-Resultado.md`, `05-Creditos-e-Faturamento.md`, `Sidebar.md`, `Task-7-Revisada.md`) e exige que o sistema "siga exatamente o design do Figma: layout, posição dos elementos, tamanhos, cores, funções e fluxo".

Busca no repositório confirma que **nenhum desses arquivos existe**:
- `Figma-Referencias/` — não encontrado
- `03-Detalhe-da-Demanda.md` — não encontrado
- `04-Revisao-de-Resultado.md` — não encontrado
- `05-Creditos-e-Faturamento.md` — não encontrado
- `Sidebar.md` — não encontrado
- `Task-7-Revisada.md` — não encontrado

O código novo (`ReviewResult.tsx`, `CreditsBilling.tsx`) contém comentários alegando fidelidade ao Figma (node-id 163-2686 e 163-2689), mas não há artefato de validação visual, nenhuma nota de vault revisada e nenhum print de referência no diff.

**Regra violada:** spec.md, "O sistema deve seguir exatamente o design do Figma"; plan.md, referência visual.
**Prejuízo concreto:** não há evidência de que layout, posição, tamanhos e cores foram verificados contra o design aprovado; o parecer de conformidade da rodada 1 já havia apontado essa lacuna e ela permanece.

Como esta é a **rodada 2**, não existe rodada 3. Este apontamento é bloqueante.

## Sugestões (não bloqueiam)

- **Sidebar renderizada duas vezes:** Em `App.tsx` as rotas `/demands/:id`, `/revisao-resultado/:demandId/:taskId` e `/creditos-faturamento` são envolvidas por `AuthLayout`, que já renderiza `<Sidebar />`. Cada componente (`DemandDetail.tsx:1246`, `ReviewResult.tsx:514`, `CreditsBilling.tsx:328`) também renderiza `<Sidebar />` diretamente. Resulta em sidebar duplicada no layout real da aplicação. Recomenda-se manter o Sidebar em um só lugar (ou no `AuthLayout`, ou nos componentes, não em ambos).
- **Link da sidebar para Revisão de Resultados sem parâmetros:** `Sidebar.tsx:242` define `to: '/revisao-resultado'` e `matchPath: '/revisao-resultado'`, mas a rota em `App.tsx:42` exige `:demandId/:taskId`. Clicar no item da sidebar navega para um caminho que não casa com a rota, resultando em tela vazia. O link só faz sentido se levar a uma tarefa concreta.
- **Métodos tipados para endpoints de crédito:** `CreditsBilling.tsx:244-278` chama `apiService.request('/credit-balance')` etc. diretamente, enquanto outros endpoints têm métodos tipados (`getDemandById`, `getPlans`). Funcional, mas inconsistente com o padrão da camada única de API.

## Observações fora do escopo deste diff

- Não foi possível executar `npx vitest run` (shell com permissão negada). O resultado dos testes não pôde ser confirmado nesta sessão. Deve ser verificado pelo implementador/usuário antes de abrir o Pull Request.
- Problemas pré-existentes que o diff não tocou (ex.: ausência de `.gitignore`, expiração de JWT não aplicada conforme `architecture.md` seção 11) são registrados aqui como candidatos a Issue de manutenção, não como apontamento desta tarefa.

---

## Resumo da verificação dos 10 pontos da rodada 2

| # | Ponto | Situação |
|---|-------|----------|
| 1 | Identificadores PT → EN | ✅ Corrigido (`ReviewResult`, `CreditsBilling`, `handleGeneratePrFinal`, `generatingPr`, `generatePullRequestFinal`, test IDs em inglês) |
| 2 | Links "Voltar ao Workspace" com `href` | ✅ Corrigido (3 links com `href="/projects"` em DemandDetail, ReviewResult, CreditsBilling) |
| 3 | Tabs com teclado + ARIA completo | ✅ Corrigido (`tablist`, `role="tab"`, `aria-controls`, `aria-selected`, `tabIndex`, setas ArrowLeft/Right/Home/End, `tabpanel`) |
| 4 | Novas rotas com Sidebar/layout | ✅ Corrigido (AuthLayout envolve todas as rotas autenticadas) |
| 5 | Rota `/revisao-resultado` com `:demandId/:taskId` | ✅ Corrigido (segmento dinâmico + `useParams`) |
| 6 | Variável `isPending` removida | ✅ Corrigido (não existe mais em DemandDetail) |
| 7 | Teste frontend para CA4 | ✅ Corrigido (`DemandDetail.test.tsx` linhas 694-736) |
| 8 | Verificação visual do Figma vs vault | ❌ **Não corrigido** (arquivos do vault não existem no repositório) |
| 9 | Arquitetura respeitada | ✅ Corrigido (apiService, tokens, React Router, TanStack Query, a11y) |
| 10 | CA1–CA6 comportamento inalterado | ✅ Corrigido (apenas identificadores e acessibilidade mudaram) |

Como o ponto 8 permanece pendente e esta é a rodada 2 (sem rodada 3), o veredito é **APONTAMENTOS**.
