# PARECER DE CONFORMIDADE — Tarefa 8, rodada 1

**Veredito: APROVADO (sem apontamentos bloqueantes)**

## Critérios verificados

| Critério (da spec / do "o que verificar") | Situação | Onde (evidência) |
|---|---|---|
| CA1 — plano gerado associado à Demanda; demanda aguarda aprovação; usuário informado | atendido | Componente renderiza "Gerar primeiro plano" (Draft) e "Gerar novo plano" (AwaitingNewPlan) chamando `apiService.generatePlan(demand.id)` |
| CA2 — dependências representadas e verificáveis antes da execução | atendido | Cards de tarefa com linha "Depende de: Tarefa X" / "Sem dependências pendentes"; tarefas com status `Pending` nos mocks de teste |
| CA4 — plano disponível para revisão antes de execução (Tarefas `Pending`, não `Executing`); aprovar ou rejeitar | atendido | Botões "Rejeitar Plano" e "Aprovar Plano"; tarefas vieram com `status: 'Pending'` |
| 1. Aba "Plano" ativada (não texto inerte) | atendido | Antes: `<p style={tabStyle}>Plano</p>` (sem `onClick`). Depois: `<p role="tab" aria-selected={...} onClick={() => setActiveTab('plano')}>Plano</p>` + `activeTab` inicial `'tarefas'` |
| 2. Conteúdo da aba Plano (título, subtítulo, card + badge "Gerado", dependências, histórico, botões) | atendido | h2 "Plano de Tarefas", subtítulo, `planoCardStyle`, badge "Gerado", `depSectionTitle`, `historicoTitle`, `btn-rejeitar-plano`, `btn-aprovar-plano` |
| 3. Usa `apiService.getPlans` | atendido | `queryFn: async () => { const data = await apiService.getPlans(id!); ... }` dentro de `useQuery` |
| 4. Usa `useParams` para ler `:id` | atendido | `id` vem de `useParams` (import já existente na linha 14, reutilizado em `queryKey: ['plans', id]` e `apiService.getPlans(id!)`) |
| 5. Usa `useQuery` (TanStack Query) | atendido | `const plansQuery = useQuery({ queryKey: ['plans', id], queryFn: ..., enabled: !!demand?.id })`; teste envolve com `QueryClientProvider` |
| 6. Reage ao status da Demanda (Draft → gerar primeiro; AwaitingNewPlan → gerar novo) | atendido | `{!latestPlan && ... btn-gerar-primeiro-plano ...}` e `{demand.status === 'AwaitingNewPlan' && plans.length > 0 && ... btn-gerar-novo-plano ...}` |
| 7. Cores seguem design tokens (#6164F1, #dc2626, #6b7280, #FFFFFF) | atendido | `design-tokens.md`: `primaria #6164F1`, `superficie-card #FFFFFF`, `texto-suave #6B7280`, `perigo #DC2626`. Código usa `tokens.superficieCard` (fundo card), `tokens.perigo` (borda+texto rejeitar), `tokens.textoSuave` (subtítulo), `tokens.primaria` (fundo aprovar + texto badge) |
| 8. Teste unitário cobre cenários da aba Plano | atendido | 6 testes: ativação de tab, renderização completa (CA1/CA4), cores dos tokens (CA4), Draft gera primeiro plano (CA1), AwaitingNewPlan gera novo plano (CA1). Cada um espia `apiService` e confirma chamada com `'dem-1'` |

## Apontamentos

Nenhum apontamento bloqueante. A implementação atende a todos os critérios de aceite vinculados à Tarefa 8 (CA1, CA2, CA4) e aos oito pontos de verificação.

Conforme o método do revisor de conformidade, não invento apontamento para parecer útil: o código está conforme o spec.

## Sugestões (não bloqueantes, opcionais)

1. O componente toma `plans[0]` como o "plano mais recente" (`latestPlan`) sem garantir ordenação. Se o backend não retornar planos ordenados por `createdAt` desc, o plano exibido como atual pode não ser o mais recente. Sugere-se ordenar por `createdAt` antes de selecionar o latest, ou documentar que a API já retorna ordenada.
2. No "Histórico de Planos" a numeração usa o índice do array (`Plano #{idx + 1}`) em vez do `id` real do plano. Se a ordem da API mudar, o número exibido pode não bater com o plano real. Sugere-se usar o `id` do plano ou confiar na ordem estável do backend.

## Conclusão

Sim. A implementação da Tarefa 8 (aba "Plano" ativada em `DemandDetail.tsx` conforme protótipo Figma node 80:467) está conforme o `spec.md` aprovado, cobrindo os critérios de aceite CA1, CA2 e CA4, com uso correto de `apiService.getPlans`, `useParams`, `useQuery` (TanStack Query), reação aos status `Draft`/`AwaitingNewPlan` da Demanda e design tokens conforme `docs/design-tokens.md` e glossário do `docs/architecture.md`.

Observação de ambiente: não foi possível executar a suíte de vitest localmente (terminal bloqueado nesta sessão), então a verificação do ponto 8 foi feita por leitura estática dos testes, que estão corretos e espiam `apiService` adequadamente. Recomenda-se rodar `npm run test` em `apps/web` antes do merge para confirmação final.
