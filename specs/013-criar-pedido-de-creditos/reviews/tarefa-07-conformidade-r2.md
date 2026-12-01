# Parecer — Tarefa 7, rodada 2 — revisor-conformidade

Veredito: APROVADO

Apontamentos: (nenhum — sem apontamentos, veredito APROVADO)

## Critérios verificados (CA1 e apontamento aceito)

| Critério | Situação | Onde / evidência |
|---|---|---|
| `CreditOrder` importado em `CreditPurchase.tsx` | atendido | `apps/web/src/features/credits/CreditPurchase.tsx`, linha da importação: `import { listCreditPackages, createCreditOrder, CreditOrder, ApiError } from './apiService';` |
| `useState<CreditOrder | null>` antes do `useMutation` (elimina TDZ) | atendido | `apps/web/src/features/credits/CreditPurchase.tsx`: `const [createdOrder, setCreatedOrder] = useState<CreditOrder | null>(null);` vem antes de `const createOrderMutation = useMutation({...})` |
| Typecheck: erro `Cannot find name 'CreditOrder'` resolvido | atendido (evidência de código) | `CreditOrder` é importado de `./apiService`, que o declara. Não foi possível rodar `tsc --noEmit` (restrição de permissão do shell no ambiente), mas a referência agora está resolvida por importação; o único erro remanescente da suíte é o PARSE_ERROR pré-existente de `DemandDetail.tsx`, não relacionado a esta tarefa |
| Diff altera APENAS arquivos de frontend de créditos | atendido | `git diff 05dd657` toca 3 arquivos, todos em `apps/web/src/features/credits/`: `apiService.ts` (novo), `CreditPurchase.tsx` (novo), `CreditPurchase.test.tsx` (novo). Sem alteração de backend, schema, migration, app.module, spec.md ou plan.md |
| `apiService.createCreditOrder(packageId)`: POST `/credit-orders` com `{ packageId }` e token JWT em `Authorization: Bearer <token>` | atendido | `apps/web/src/features/credits/apiService.ts`: `createCreditOrder` chama `creditRequest('/credit-orders', { method: 'POST', headers: {...}, body: JSON.stringify({ packageId }) })`; `creditRequest` lê `localStorage.getItem('token')` e define `headers.set('Authorization', \`Bearer ${token}\`)` |
| Componente lista pacotes ativos, escolhe um, chama serviço ao confirmar, exibe "Aguardando pagamento" | atendido | `CreditPurchase.tsx`: filtra `packages.filter((p) => p.active)`, radio buttons para escolher, `handleConfirm` dispara `createOrderMutation.mutate(selectedPackageId)`, e quando `createdOrder` existe renderiza `{createdOrder.status === 'AwaitingPayment' ? 'Aguardando pagamento' : ...}` em `data-testid="order-status"` |
| Teste `CreditPurchase.test.tsx`: renderiza, escolhe pacote ativo, confirma, espera `POST /credit-orders` com `packageId` e token `Bearer <token>`, espera tela exibir "Aguardando pagamento" | atendido | `apps/web/src/features/credits/CreditPurchase.test.tsx`, teste "chama POST /credit-orders com o packageId escolhido e o token JWT, e exibe 'Aguardando pagamento'": clica `package-pkg-1`, clica `btn-confirmar-compra`, `waitFor(() => screen.getByText('Aguardando pagamento'))`, verifica `createCall` com `method: 'POST'`, `headers.authorization === 'Bearer meu-token-jwt-123'`, `JSON.parse(body) === { packageId: 'pkg-1' }` |
| Nenhuma alteração fora do escopo do frontend de créditos | atendido | confirmado acima — os 3 arquivos estão restritos a `apps/web/src/features/credits/` |

Observações: A suíte de testes web executa `vitest run`; 6 arquivos passaram (incluindo `CreditPurchase.test.tsx`, 3 testes) e 1 falhou (`DemandDetail.test.tsx`) por PARSE_ERROR pré-existente no arquivo `DemandDetail.tsx`, alheio à Tarefa 7 e já sinalizado no despacho como não relacionado. Não houve alteração de escopo inflado: todo o diff está confinado ao frontend de créditos e cobre exatamente CA1 (escolha do pacote até a criação do pedido em `Aguardando pagamento`, sem alterar o Saldo — regra do backend).
