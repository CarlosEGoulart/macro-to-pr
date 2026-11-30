# PARECER DE CÓDIGO — Tarefa 1, rodada 1

**Veredito: APROVADO** (sem apontamentos)

A implementação do método `rejectPlan(planId, rejectionReason)` está conforme o `docs/architecture.md` para esta tarefa. Não há apontamentos a registrar.

## Detalhamento por ponto de verificação

| # | Verificação | Status | Evidência |
|---|-------------|--------|-----------|
| 1 | Camada de serviço (API) entre tela e backend (ID6) | Conforme | `rejectPlan` pertence ao objeto `apiService` (`apps/web/src/features/auth/apiService.ts`), que é o ponto único de entrada para chamadas à API. |
| 2 | Uso de `this.request(...)` em vez de `fetch` direto | Conforme | `rejectPlan` chama `this.request('/plans/${planId}/reject', ...)`. Não há `fetch` direto neste método. |
| 3 | Cabeçalho `Authorization: Bearer <token>` enviado em toda chamada (RN10) | Conforme | `request()` lê `localStorage.getItem('token')` e injeta `headers.set('Authorization', \`Bearer ${token}\`)`. `rejectPlan` delega a `this.request()`, portanto o cabeçalho é enviado automaticamente. |
| 4 | Padrão try/catch + `ApiError` igual a `createDemand`, `syncRepositories`, `getDemandById` | Conforme | `rejectPlan` segue o mesmo padrão: `try { this.request(...) } catch { throw new ApiError('Erro de conexão...', null) }` + `if (!response.ok) { ... throw new ApiError(message, response.status) }`. Idêntico aos métodos de referência citados. |
| 5 | Violação de camada (componente acessando `fetch` direto) | Conforme | Nenhum componente acessa `fetch` direto. As únicas chamadas diretas a `fetch` no arquivo são `authGitHub` (usada `window.location` por motivo de CORS do GitHub, exceção documentada) e `handleGitHubCallback` (callback do OAuth GitHub). `rejectPlan` não as toca. |
| 6 | Nomes PT→EN em variáveis/funções | Conforme | `rejectPlan`, `planId`, `rejectionReason` estão em inglês, alinhados ao glossário PT→EN (seção 3 do `architecture.md`). O valor de teste `'motivo-da-rejeicao'` aparece apenas como dado de teste, não como identificador de código. |

## Tarefa 1 (texto literal): `rejectPlan(planId, rejectionReason) envia o motivo no corpo`

Conforme. O método agora assina `(planId: string, rejectionReason: string)` e envia o corpo `JSON.stringify({ rejectionReason })` com cabeçalho `Content-Type: application/json`. O teste correspondente foi atualizado para afirmar o corpo `{ rejectionReason: 'motivo-da-rejeicao' }` e o cabeçalho `content-type: application/json`.

## Conclusão

A implementação está conforme o `docs/architecture.md` para esta tarefa: separação de camadas respeitada (ID6), ponto único de autenticação via `this.request()`, cabeçalho `Authorization: Bearer` injetado automaticamente, padrão try/catch + `ApiError` idêntico aos métodos de referência, sem violação de camada e nomes em inglês. **APROVADO sem apontamentos**.