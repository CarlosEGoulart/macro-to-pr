# PARECER DE CÓDIGO — Tarefa 7, rodada 1

**Veredito: APROVADO (sem apontamentos)**

A implementação dos quatro métodos da Tarefa 7 (`generatePlan`, `getPlans`, `approvePlan`, `rejectPlan`) está conforme o `docs/architecture.md`. Não há apontamentos de não-conformidade.

---

### Detalhamento por ponto de verificação

| # | Verificação | Status | Evidência |
|---|-------------|--------|-----------|
| 1 | Camada de serviço (`apiService`) entre tela e API (ID6) | ✅ | Os métodos vivem em `apps/web/src/features/auth/apiService.ts`, a camada de serviço existente; a tela não chama `fetch` diretamente. |
| 2 | Todos os 4 métodos usam `this.request(...)` (ponto único de auth) | ✅ | `generatePlan`, `getPlans`, `approvePlan`, `rejectPlan` delegam tudo a `this.request(...)`. Nenhum `fetch` nem `localStorage` direto nos métodos. |
| 3 | `Authorization: Bearer <token>` em toda chamada (RN10) | ✅ | `request()` (linhas 32–49) lê o token de `localStorage` e injeta o cabeçalho `Authorization: Bearer ${token}`; todos os 4 métodos passam por `request()`. |
| 4 | `API_BASE_URL` como base para caminhos relativos | ✅ | `request()` prefixa caminhos que iniciam com `/` com `API_BASE_URL` (linhas 38–41). Os testes confirmam `${API_BASE_URL}/demands/demand-1/plans` e `${API_BASE_URL}/plans/plan-1/approve`. |
| 5 | Verbos HTTP corretos | ✅ | `generatePlan` = POST, `getPlans` = GET, `approvePlan` = PATCH, `rejectPlan` = PATCH. |
| 6 | Caminhos corretos | ✅ | `generatePlan`/`getPlans`: `/demands/${demandId}/plans`; `approvePlan`: `/plans/${planId}/approve`; `rejectPlan`: `/plans/${planId}/reject`. |
| 7 | Teste com mock de `fetch` | ✅ | O bloco `describe('apiService — Plano de Tarefas...')` (linhas 166–262 do teste) mocka `globalThis.fetch` e cobre cada método com dois testes (sucesso + erro). |
| 8 | Sem violação de padrão existente | ✅ | O padrão try/catch (erro de rede → `ApiError` com `status: null`) + `if (!response.ok)` (erro de negócio → `ApiError` com status) é idêntico ao de `createDemand`, `syncRepositories` e `getDemandById`. O retorno `response.json()` segue a mesma forma. |

---

### Sugestões (não bloqueantes)

- O tipo de retorno `Promise<unknown>` é aceitável, mas métodos existentes como `developerProfile` e `syncRepositories` usam tipos mais específicos. Se houver tipos derivados do OpenAPI para `TaskPlan`, considerar tipar os retornos para ganhar tipo-safe no front. (Não é exigido pelo architecture.md.)
- O corpo `JSON.stringify({})` enviado em `generatePlan` (POST sem payload real) funciona, mas vale confirmar com o backend se esse endpoint espera corpo vazio ou pode omitir o `Content-Type`/`body`. (Consistente com `createDemand`, que envia corpo; não é violação.)

---

### Conclusão

A implementação está conforme o `docs/architecture.md` para esta tarefa. Respeita a separação de camadas (ID6), o ponto único de autenticação via `this.request()` com `Authorization: Bearer` (RN10), o prefixo `API_BASE_URL`, os verbos e caminhos corretos, e segue o padrão de erro/rede já estabelecido no código. Os testes cobrem os quatro métodos com mock de `fetch`.

**Veredito final: APROVADO sem apontamentos.**
