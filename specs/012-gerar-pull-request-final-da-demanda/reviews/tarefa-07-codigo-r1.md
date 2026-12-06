# Parecer de Código — Tarefa 7

**Veredito:** APONTAMENTOS

## Contexto

Revisão estática do diff entre `3f5c4289` e o working tree, limitada aos arquivos da Tarefa 7 (frontend US10), contra `docs/architecture.md` e o plano da tarefa. Não foi possível executar `npx vitest run` (ambiente bloqueou o shell durante a revisão); a avaliação é feita por leitura direta do código.

Arquivos tocados no diff:
- `apps/web/src/App.tsx` (rotas)
- `apps/web/src/features/layout/Sidebar.tsx` + `Sidebar.test.tsx` (novo)
- `apps/web/src/features/layout/Header.tsx` (não modificado, referência)
- `apps/web/src/features/projects/ProjectsSelect.tsx` + `ProjectsSelect.test.tsx`
- `apps/web/src/features/demands/DemandDetail.tsx` + `DemandDetail.test.tsx`
- `apps/web/src/features/demands/RevisaoResultado.tsx` + `RevisaoResultado.test.tsx` (novos)
- `apps/web/src/features/credits/CreditosFaturamento.tsx` + `CreditosFaturamento.test.tsx` (novos)
- `apps/web/src/features/auth/apiService.ts` + `apiService.test.ts`
- `apps/web/src/features/demands/CreateDemandModal.tsx` (não estava na lista prevista)

## O que está conforme (pontos fortes)

- Componentes funcionais com hooks (`useState`, `useEffect`, `useQuery`, `useNavigate`, `useParams`, `useLocation`).
- Estilos via `style` (inline), compatíveis com jsdom.
- Design tokens do modo claro definidos localmente em cada componente, coerentes com `docs/design-tokens.md` (`primaria: #6164F1`, `texto: #111827`, `textoSuave: #6B7280`, `sucesso: #16A34A`, `perigo: #DC2626`, espaçamento base 4px).
- `apiService` como camada única de chamada à API: `request()` lê o token de `localStorage` e injeta `Authorization: Bearer <token>` (apiService.ts:32-49). `gerarPullRequestFinal` usa `this.request()` (apiService.ts:396-425).
- React Router v6 (`BrowserRouter`, `Routes`, `Route`, `useNavigate`, `useParams`, `useLocation`, `MemoryRouter` nos testes).
- TanStack Query (`useQuery`) para dados em `DemandDetail`, `RevisaoResultado`, `CreditosFaturamento`.
- Tratamento de erro com `ApiError`, sem engolir falhas silenciosamente.
- Nenhum segredo/URL hardcoded.
- Textos da UI em português (PT-BR), conforme exigido.
- CA1–CA6 cobertos na aba Pull Request de `DemandDetail`: botão de geração, erro quando há tarefas pendentes (CA2), exibição da referência do PR (CA3/CA4), estado de falha persistido com retry (CA5), erro de permissão 403 (CA6).
- Sidebar agora tem `to`/`matchPath` em todos os itens (Sidebar.tsx:241-252).
- `ProjectsSelect` escuta evento `demand-created` para atualizar a listagem (ProjectsSelect.tsx:501-527).
- Testes escritos para cada tela nova/corrigida (TDD respeitado em espírito).

## Apontamentos (bloquam a aprovação)

### 1. Identificadores em português — viola padrão de nomenclatura do architecture.md

O `architecture.md` declara: *"Nomes em inglês para identificadores (variáveis/funções), textos da UI em português (projeto em PT-BR)."* Várias entidades da tarefa usam português em identificadores de código:

- Componentes: `RevisaoResultado` (RevisaoResultado.tsx:366), `CreditosFaturamento` (CreditosFaturamento.tsx:237).
- Funções: `handleGerarPrFinal` (DemandDetail.tsx:1050), `handleContinuarPagamento` (CreditosFaturamento.tsx:293), `handleAprovar` (RevisaoResultado.tsx:437), `handleRejeitar` (RevisaoResultado.tsx:453).
- Variáveis/estado: `gerarPrLoading`, `gerarPrError`, `gerarPrSuccess` (DemandDetail.tsx:1046-1048), `decision`, `decisionReason`, `decisionError`, `deciding` (RevisaoResultado.tsx:372-375), `statusConfig`, `statusConf`, `currentOrder` (CreditosFaturamento.tsx:285-320).
- Método da API: `gerarPullRequestFinal` (apiService.ts:396).
- Test IDs e seletores em português: `btn-gerar-pr-final`, `btn-gerar-primeiro-plano`, `btn-gerar-novo-plano`, `btn-rejeitar-plano`, `btn-aprovar-plano`, `rejection-reason-input`, `rejection-error`, `plano-card`, `btn-confirmar-rejeicao` (DemandDetail.test.tsx e fontes).

**Regra violada:** padrão de nomenclatura declarado em `docs/architecture.md` (seção de padrões cobrados pelos IDs / boas práticas do repositório).
**Prejuízo concreto:** inconsistência com o restante do código-base, que usa inglês para identificadores (`apiService`, `createDemand`, `getPlans`, `approvePlan`, `rejectPlan`). Dificulta leitura e manutenção por desenvolvedores que seguem o padrão declarado e cria dois padrões distintos no mesmo front-end.

### 2. Acessibilidade: links de navegação sem `href` não são focáveis por teclado

O link "Voltar ao Workspace" é renderizado como `<a role="link" onClick={...}>` sem `href` em:
- `DemandDetail.tsx:1227-1236`
- `RevisaoResultado.tsx:514-521`
- `CreditosFaturamento.tsx:329-336`

Um `<a>` sem `href` não entra na ordem de tabulação nativa e não é ativável via Enter/Space por usuários de teclado.

**Regra violada:** requisito de acessibilidade "teclado" declarado no plano da Tarefa 7 e em `docs/architecture.md` (stack/frontend exige a11y com contraste, teclado, leitor de tela, labels claros).
**Prejuízo concreto:** usuários que navegam apenas por teclado não conseguem alcançar o link de retorno, travando a navegação nessas telas.

### 3. Acessibilidade: abas (tabs) sem navegação por teclado nem ARIA completo

Em `DemandDetail.tsx:1292-1318`, as tabs usam `<p role="tab" onClick>`:
- `<p>` não é elemento focável nativamente.
- Não há navegação com setas direcionais (ArrowLeft/Right).
- Não há `aria-controls` ligando cada tab ao seu painel de conteúdo.
- Não há `tablist` envolvente com `role="tablist"`.

**Regra violada:** requisito de acessibilidade "teclado" e "leitor de tela" do plano da Tarefa 7.
**Prejuízo concreto:** usuários de teclado e leitores de tela não conseguem navegar entre as tabs Plano/Tarefas/Pull Request de forma acessível.

### 4. Novas rotas renderizadas sem Sidebar/layout

Em `App.tsx:32-33`, as rotas `/revisao-resultado` e `/creditos-faturamento` renderizam os componentes diretamente, sem envolver em um layout que inclua o `Sidebar`. O `Sidebar` só aparece em `ProjectsSelect` e `DemandDetail`.

**Regra violada:** coerência de navegação (o sidebar deve estar disponível nas telas autenticadas; o próprio plano lista o sidebar como item a corrigir/ativar).
**Prejuízo concreto:** ao navegar para `/revisao-resultado` ou `/creditos-faturamento`, o usuário perde a barra lateral e não consegue voltar ao Workspace ou acessar outras seções pelo sidebar. Além disso, o sidebar referencia `/contas-desenvolvedores` (Sidebar.tsx:251) mas não existe rota para ela em `App.tsx`.

### 5. Rota `/revisao-resultado` recebe parâmetros vazios e sem segmento dinâmico

`App.tsx:32` declara `<Route path="/revisao-resultado" element={<RevisaoResultado demandId="" taskId="" />} />`:
- O path é fixo, não captura `:demandId`/`:taskId`.
- Os valores passados são strings vazias.

**Prejuízo concreto:** não há como navegar para a revisão de uma tarefa específica a partir da UI (os cards de tarefa em `DemandDetail` têm `canViewResult` mas não disparam navegação com IDs). A tela não cumpre sua função de exibir o resultado de uma tarefa concreta.

### 6. Variável não utilizada (código morto)

`DemandDetail.tsx:1211`: `const isPending = demand.status === 'Pendente';` é declarada e nunca lida.

**Regra violada:** código morto / abstração sem ganho (`docs/architecture.md`, ponto "abstração criada para um caso só — indireção sem ganho").
**Prejuízo concreto:** falsa impressão de lógica ativa; polui o componente e pode enganar futuros mantenedores.

## Sugestões (não bloqueam)

- **Emojis em botões sem `aria-hidden`:** os botões `✅ Aprovar` e `❌ Rejeitar` em `RevisaoResultado.tsx:616-643` incluem emojis no texto visível, que leitores de tela anunciam (ex.: "white heavy check mark Aprovar"). Sugestão: envolver o emoji em `<span aria-hidden="true">` e manter o texto acessível.
- **Diff sem semântica de bloco de código:** o diff é renderizado em `<p>` com `whiteSpace: 'pre-wrap'` (`RevisaoResultado.tsx:581-597`). Sugestão: usar `<pre><code>` para que leitores de tela anunciem como bloco de código.
- **Uso bruto de `apiService.request` em endpoints de créditos:** `CreditosFaturamento.tsx:244-278` chama `apiService.request('/credit-balance')` etc. diretamente, enquanto outros endpoints têm métodos tipados (`getDemandById`, `getPlans`). É funcional (passa pela camada única), mas inconsistente. Sugestão: adicionar métodos tipados em `apiService` para crédito/pedidos/movimentações.
- **Tipagem fraca em `getPlans`:** retornos são `Promise<unknown>` com casts `as any[]` / `as TaskPlanApi[]` (`RevisaoResultado.tsx:382`, `DemandDetail.tsx:1132`). Sugestão: tipar corretamente o retorno.
- **`CreateDemandModal.tsx` modificado mas não na lista prevista:** a alteração (envio do evento `demand-created`, CreateDemandModal.tsx:323-327) é suporte legítimo à funcionalidade de listagem, mas não estava entre os "arquivos previstos" do plano. Deve ser mantido, mas é um desvio de escopo a ser ciente.

## Observações fora do escopo deste diff

- Não foi possível executar `npx vitest run` (shell bloqueado durante esta sessão de revisão). O resultado dos testes não pôde ser confirmado. Deve ser verificado pelo implementador/usuário antes de abrir o Pull Request.
- Problemas pré-existentes que o diff não tocou (ex.: ausência de `.gitignore`, expiração de JWT não aplicada conforme `architecture.md` seção 11) são registrados aqui apenas como candidatos a Issue de manutenção, não como apontamento desta tarefa.

---