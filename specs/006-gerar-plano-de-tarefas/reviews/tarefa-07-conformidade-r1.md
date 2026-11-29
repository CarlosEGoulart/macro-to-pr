# PARECER DE CONFORMIDADE — Tarefa 7, rodada 1

**Veredito: APROVADO (sem apontamentos)**

Justificativa: todos os quatro métodos da Tarefa 7 estão implementados no `apiService.ts`, respeitam os endpoints e verbos exigidos pelo spec.md (CA1 e CA4), usam exclusivamente a camada única `this.request(...)` (que injeta o `Authorization: Bearer <token>` do `localStorage`), lançam `ApiError` tanto em erro de rede quanto em `!response.ok`, e o teste unitário cobre os quatro métodos com mock de `fetch`, token em `localStorage`, verificação de URL, verbo, cabeçalho e cenário de erro.

---

## Critérios verificados

| Critério (da spec / do despacho) | Situação | Onde |
|---|---|---|
| `generatePlan(demandId)` existe | atendido | `apps/web/src/features/auth/apiService.ts:248` |
| `generatePlan` chama `POST /demands/:id/plans` com `Authorization: Bearer <token>` | atendido | `apiService.ts:251-255` + `request` injeta token em `apiService.ts:33-37`; teste em `apiService.test.ts:180-190` |
| `getPlans(demandId)` existe | atendido | `apiService.ts:285` |
| `getPlans` chama `GET /demands/:id/plans` com `Authorization: Bearer <token>` | atendido | `apiService.ts:288-290` + token via `request`; teste em `apiService.test.ts:201-211` |
| `approvePlan(planId)` existe | atendido | `apiService.ts:318` |
| `approvePlan` chama `PATCH /plans/:id/approve` com `Authorization: Bearer <token>` | atendido | `apiService.ts:321-323` + token via `request`; teste em `apiService.test.ts:222-232` |
| `rejectPlan(planId)` existe | atendido | `apiService.ts:351` |
| `rejectPlan` chama `PATCH /plans/:id/reject` com `Authorization: Bearer <token>` | atendido | `apiService.ts:354-356` + token via `request`; teste em `apiService.test.ts:243-253` |
| Todos usam `this.request(...)` (camada única, sem `fetch`/`localStorage` direto) | atendido | `apiService.ts:248-377` todos delegam a `this.request` |
| Todos lançam `ApiError` em erro de rede e `!response.ok` | atendido | `try/catch → ApiError(status null)` + `if (!response.ok) → ApiError(status)` em cada método |
| Teste cobre os 4 métodos com mock de `fetch`, token em `localStorage`, URL, verbo, cabeçalho e erro | atendido | `apiService.test.ts:166-261` (mock `fetch`, `localStorage.setItem('token', ...)`, 4 testes de contrato + 4 testes de erro) |

---

## Limitação de execução

Não foi possível executar `vitest run` neste ambiente (o `shell` está negando execução de comandos de teste), então a passagem dos testes não pôde ser confirmada por execução real. A análise acima é estática e integral: estrutura, asserções e mocks dos testes estão corretos e cobrem todos os critérios. Recomenda-se que o implementador rode `vitest run src/features/auth/apiService.test.ts` localmente antes de abrir o PR.

---

## Conclusão

Sim. A implementação está conforme o `spec.md` para a Tarefa 7 (CA1 e CA4). Veredito: **APROVADO sem apontamentos.**
