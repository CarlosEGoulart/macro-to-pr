# Task 7 (Revisada) — Frontend: Correções gerais + telas faltantes + Geração de PR final

**Issue:** #12 — `012-gerar-pull-request-final-da-demanda`  
**US:** US10 — Gerar Pull Request final da Demanda  
**Vinculado ao vault:** `Figma-Referencias/` (3 prints), `03-Detalhe-da-Demanda.md`, `04-Revisao-de-Resultado.md`, `05-Creditos-e-Faturamento.md`, `Sidebar.md`

---

## Motivo da revisão de escopo

A tela de geração de PR final (US10 / Task 7 original) **depende de todo o ciclo anterior estar funcionando no front-end**:

- O desenvolvedor precisa **ver a demanda criada** no workspace (US03)
- Precisa navegar pelo **sidebar** corretamente (Detalhe da Demanda, Revisão de Resultados, Créditos & Faturamento)
- Precisa da tela de **Detalhe da Demanda** exibindo dados completos (tarefas, planos, PR)
- Precisa da tela de **Revisão de Resultado** para aprovar/rejeitar resultados antes de chegar ao PR (US07/US08)
- Precisa de **Créditos & Faturamento** para ter saldo e executar tarefas (US11-US13)

Sem essas telas funcionais, o fluxo de PR final não pode ser executado. Por isso, o escopo da Task 7 é ampliado para cobrir **todas as incoerências do front-end** antes/de junto com a tela de PR.

---

## Referências visuais (Figma — exatamente este design)

| Tela | Nó Figma | Frame | Print no vault |
|------|----------|-------|----------------|
| Detalhe da Demanda | `163-2683` | `2:8107` | `Figma-Referencias/03-Detalhe-da-Demanda.png` |
| Revisão de Resultado | `163-2686` | `2:7874` | `Figma-Referencias/04-Revisao-de-Resultado.png` |
| Créditos & Faturamento | `163-2689` | `2:7599` | `Figma-Referencias/05-Creditos-e-Faturamento.png` |

O sistema deve seguir **exatamente** o design do Figma: layout, posição dos elementos, tamanhos, cores, funções e fluxo.

---

## Incoerências do front-end a corrigir (sem deixar nenhuma para trás)

### 1. Sidebar não funcionando como deveria
**Arquivo:** `apps/web/src/features/layout/Sidebar.tsx` (`defaultSidebarSections`)

Problemas:
- **Detalhe da Demanda**: tem `matchPath: '/demands'` mas **sem `to`** → clicar não navega.
- **Revisão de Resultado**: sem `to` e sem `matchPath` → item morto.
- **Créditos & Faturamento**: sem `to` e sem `matchPath` → item morto.
- **Contas de Desenvolvedores**: sem `to` e sem `matchPath` → item morto.

Correção: adicionar `to` (e `matchPath` quando for rota com parâmetro) a cada item, e criar as rotas/telas faltantes.

### 2. Front-end não apresentando a demanda criada
**Arquivo:** `apps/web/src/features/projects/ProjectsSelect.tsx`

Problema: após criar uma demanda via `+ Nova Demanda` (`CreateDemandModal`), a nova demanda **não aparece** na listagem de demandas do projeto selecionado. Falta recarregar/atualizar a lista local de demandas após a criação.

Correção: ao criar demanda, adicioná-la ao estado `demands` ou recarregar a lista via `apiService.getDemandsByProject(projectId)` (ou similar).

### 3. Falta de tela de 'Detalhes da Demanda' (ou não está sendo exibida)
**Arquivo:** `apps/web/src/features/demands/DemandDetail.tsx` + `App.tsx`

Status: a rota `/demands/:id` existe e renderiza `DemandDetail`, mas:
- O item da Sidebar "Detalhe da Demanda" não navega (veja #1).
- `DemandDetail` carrega apenas dados básicos da demanda (`getDemandById`) e **não carrega tarefas, planos nem referência de PR**. As abas "Plano", "Tarefas" e "Pull Request" estão parciais/inertes.
- Não há exibição da referência do PR (CA3 da US10).

Correção: completar `DemandDetail` para carregar tarefas, planos e referência de PR; conectar a aba "Pull Request" com a ação de gerar PR.

### 4. Falta de rota e tela para "Revisão de Resultado"
**Não existe.** Não há rota nem tela.

Correção: criar rota (ex.: `/demands/:demandId/tarefas/:taskId/revisao`) e tela `RevisaoResultado.tsx` seguindo o Figma nó `163-2686` (frame `2:7874`):
- Back link "Voltar à Demanda"
- Page header: "Revisão de Resultado" + badge "Aguardando decisão" + meta chips (Demanda, Tarefa, Tentativa)
- Separação de papéis: Agente executor vs Agente revisor independente
- Grid 2 colunas: Resultado da Tentativa (com diff) | Revisão Independente (parecer + observações)
- Decisão do Desenvolvedor: botões "Aprovar Resultado" / "Rejeitar Resultado"
- Histórico da Tarefa (timeline)

### 5. "Créditos & Faturamento" não existe
**Não existe.** Não há rota nem tela. (Existe `CreditPurchase.tsx` isolado, sem rota.)

Correção: criar rota (ex.: `/creditos`) e tela `CreditosFaturamento.tsx` seguindo o Figma nó `163-2689` (frame `2:7599`):
- Header: "Créditos & Faturamento"
- Seção Saldo Disponível: "Saldo disponível" + valor + helper (1 crédito por tentativa)
- Seção Pedido Atual: ID, status badge (sem amarelo/amber), pacote selecionado, valor total, helper informativo, botões "Voltar" / "Continuar para pagamento"
- Seção Histórico de Movimentações: tabela DATA | DESCRIÇÃO | CRÉDITOS | SALDO | STATUS
- Conectar com `CreditPurchase` (US11) e pagamento externo (US12)

### 6. Tela de geração de PR final da Demanda (Task 7 original — mantida e ampliada)
**Arquivo:** `apps/web/src/features/demands/` (nova tela)

Tela para solicitar geração de PR final de uma Demanda (CA1–CA6 da US10):
- Botão/ação de gerar PR (visível quando demanda está "Pronta para PR")
- Exibição de erro quando há tarefas pendentes (CA2) — listar quais tarefas impedem
- Exibição da referência do PR após sucesso (CA3)
- Redirecionamento quando PR já existe (CA4)
- Estado de falha e botão de retry (CA5)
- Erro de permissão (CA6)
- Design seguindo o Figma (aba "Pull Request" do Detalhe da Demanda)

---

## Critérios de aceite da Task 7 (revisada)

Ao concluir esta task, o front-end deve:

1. ✅ Sidebar: todos os itens navegam (Início/Acesso, Workspace, Detalhe da Demanda, Revisão de Resultados, Créditos & Faturamento, Contas de Desenvolvedores) com `to` e `matchPath` corretos; destaque de rota ativa funcionando.
2. ✅ Workspace (`/projects`): exibe projetos e suas demandas; após criar uma demanda, ela aparece na listagem do projeto.
3. ✅ Detalhe da Demanda (`/demands/:id`): exibe título, status, projeto/repositório, abas Plano/Tarefas/Pull Request funcionais, tarefas com ações (ver resultado, regenerar, iniciar execução), painel lateral Política de Créditos.
4. ✅ Revisão de Resultado: rota + tela exibindo diff, parecer da revisão independente, ações aprovar/rejeitar, histórico da tarefa — seguindo o Figma.
5. ✅ Créditos & Faturamento: rota + tela exibindo saldo, pedido atual com status de pagamento, botão continuar para pagamento, histórico de movimentações — seguindo o Figma.
6. ✅ Geração de PR final: tela/ação para gerar PR, com tratamento de CA1–CA6 (erro de tarefas pendentes, referência do PR, idempotência, estado de falha + retry, erro de permissão).
7. ✅ Acessibilidade: contraste, teclado, leitor de tela, labels claros (conforme design tokens e Figma).
8. ✅ Testes: teste de componente/integração do front-end que valida o fluxo (endpoint `POST /demandas/:id/gerar-pr` e resposta da interface).

---

## Arquivos previstos (front-end)

- `apps/web/src/features/layout/Sidebar.tsx` — correção dos `to`/`matchPath` dos itens
- `apps/web/src/features/projects/ProjectsSelect.tsx` — atualizar lista de demandas após criação
- `apps/web/src/features/demands/DemandDetail.tsx` — completar carregamento de tarefas/planos/PR; ativar aba Pull Request
- `apps/web/src/features/demands/RevisaoResultado.tsx` (NOVO) — tela de revisão de resultado
- `apps/web/src/features/credits/CreditosFaturamento.tsx` (NOVO) — tela Créditos & Faturamento
- `apps/web/src/features/demands/GerarPrFinal.tsx` (NOVO) — tela de geração de PR final (ou integrar em DemandDetail)
- `apps/web/src/features/auth/apiService.ts` — adicionar métodos faltantes (getDemands, gerarPullRequestFinal, etc.)
- `App.tsx` — adicionar novas rotas
- Testes: `*.test.tsx` para cada nova tela/correção

---

## Depende de

- Backend: endpoints já implementados para planos, execuções, resultados, créditos (Issues #6, #8, #10, #13, #14, #15) e endpoint `POST /demandas/:id/gerar-pr` (Issue #12 backend, tarefas 1–6).
- O design de referência está no Figma (fileKey `edq6lzgx0DPXApm2WZLpxT`, nós `163-2683`, `163-2686`, `163-2689`) e nos prints do vault (`Figma-Referencias/`).

---

## Critérios sem tarefa

<!-- Precisa ficar vazio. Se sobrou critério aqui, falta tarefa. -->
-
