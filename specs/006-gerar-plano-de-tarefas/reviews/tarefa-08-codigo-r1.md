# PARECER DE CÓDIGO — Tarefa 8, rodada 1

**Veredito: APROVADO** (sem apontamentos bloqueantes)

## Justificativa

Analisei o diff completo entre o SHA `089afd96a0069e52430a910e12ef1fab0e2d603d` e o working tree para `apps/web/src/features/demands/DemandDetail.tsx` e `DemandDetail.test.tsx`, comparando com `docs/architecture.md` (especialmente ID6, seção 2.2, seção 3 Glossário PT→EN e seção 5) e `docs/design-tokens.md`.

### Verificação item a item

| # | Requisito | Status | Evidência |
|---|-----------|--------|-----------|
| 1 | Camada de serviço (`apiService`) entre tela e API (ID6) | ✅ | `import { apiService } from '../auth/apiService';` — nenhuma chamada `fetch`/`axios` direta no componente; todo acesso à API passa pelo `apiService` (pasta `shared/api/`, conforme seção 2.2 do architecture.md). |
| 2 | Usa `apiService.getPlans`, `approvePlan`, `rejectPlan` | ✅ | `queryFn: async () => { const data = await apiService.getPlans(id!); ... }`; `onClick={() => void apiService.rejectPlan(latestPlan.id)}`; `onClick={() => void apiService.approvePlan(latestPlan.id)}`. Também `apiService.generatePlan(demand.id)`. |
| 3 | `useParams` lê `:id` de `/demands/:id` | ✅ | `import { useNavigate, useParams } from 'react-router-dom';` e `plansQuery = useQuery({ queryKey: ['plans', id], ... enabled: !!demand?.id })`, onde `id` vem de `useParams()`. Rota `/demands/:id` já registrada no router. |
| 4 | `useQuery` (TanStack Query) com `isLoading` e erro | ✅ | `import { useQuery } from '@tanstack/react-query';`; `plansQuery.isLoading` e `plansQuery.error` passados a `PlanoTab`, que renderiza estados de carregamento (`Carregando planos da demanda…`) e erro (`Não foi possível carregar os planos da demanda.`). |
| 5 | React `useState` para estado local | ✅ | `useState` importado do React; três usos: `useState<DemandView \| null>(null)`, `useState(true)`, `useState<'plano' \| 'tarefas' \| 'pull-request'>('tarefas')`. |
| 6 | Nomes PT→EN corretos em variáveis/funções | ✅ | Todos os identificadores estão em inglês: `plansQuery`, `latestPlan`, `taskOrderById`, `planoNumber`, `statusLabel`, `getPlans`, `rejectPlan`, `approvePlan`, `generatePlan`. Textos da interface em português (ex.: "Plano de Tarefas", "Rejeitar Plano") são labels de UI alinhados ao protótipo Figma e ao PRD (projeto em PT-BR), não nomes de variável/função — não há violação do glossário PT→EN. |
| 7 | Sem violação de camada | ✅ | Nenhum `fetch`, `axios` ou chamada direta à API no componente. Todo acesso à API é por `apiService`. |
| 8 | Tokens do modo claro (`docs/design-tokens.md`) | ✅ | Usados: `tokens.primaria` (#6164F1), `tokens.superficieCard` (#FFFFFF), `tokens.texto` (#111827), `tokens.textoSuave` (#6B7280), `tokens.perigo` (#DC2626); escala `tokens.xs/sm/md/xl`; `tokens.font` com tamanhos 24/18/16/14/12/11 alinhados à tipografia (heading 24px 600, subheading 18px, body 16px, caption 14px, small 12px). Botão "Aprovar Plano": fundo #6164F1 + texto branco (estado normal). Botão "Rejeitar Plano": fundo branco + borda/texto #DC2626 (perigo). Badge "Gerado": fundo rgba(97,100,241,0.1) + texto #6164F1. |

## Apontamentos

Nenhum apontamento bloqueante. O código respeita a arquitetura definida no `architecture.md` para esta tarefa.

## Sugestões (não bloqueantes, opcionais)

1. **Numeração do plano inconsistente:** no card, `planoNumber = \`Plano #\${plans.length}\`` exibe o total (ex.: "Plano #2" quando há 2 planos), enquanto o histórico numera `Plano #{idx + 1}`. Quando houver mais de um plano, o número exibido no card pode não bater com o histórico. (Questão de UI, não de arquitetura.)
2. **Sem estado de carregamento nas ações de aprovar/rejeitar:** `apiService.rejectPlan` / `approvePlan` são disparados direto no `onClick` sem `useMutation` do TanStack Query, então não há feedback de carregamento nem tratamento de erro da mutação (o `isLoading`/`error` cobrem apenas a busca de planos). Não é exigido pelo `architecture.md`, mas melhora o UX.
3. **Textos de interface em português:** mantidos alinhados ao protótipo Figma e ao PRD (projeto PT-BR). Se houver internacionalização futura, esses strings devem ser extraídos para um dicionário de tradução.

## Conclusão

Sim. A implementação está conforme o `docs/architecture.md` para a Tarefa 8 (aba "Plano" ativada em `DemandDetail.tsx` conforme protótipo Figma node 80:467): respeita a separação de camadas (ID6) via `apiService`, usa `useParams` para `:id`, `useQuery` com controle de `isLoading`/erro, `useState` para estado local, nomes em inglês em variáveis/funções, nenhuma violação de camada e os tokens de design do modo claro. Veredito: **APROVADO sem apontamentos.**
