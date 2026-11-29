# PARECER DE CONFORMIDADE — Tarefa 1, rodada 1

**Veredito: APROVADO** (sem apontamentos)

A implementação do `rejectPlan(planId, rejectionReason)` atende integralmente aos critérios de aceite CA2 e RN02 do spec.md aprovado.

## Critérios verificados

| Critério | Situação | Onde |
|----------|----------|------|
| CA2 — Dado que existe um Plano de Tarefas gerado para uma Demanda minha, quando o rejeito e informo o motivo da rejeição, então o plano é rejeitado e nenhuma de suas Tarefas pode ser executada. | Atendido | `rejectPlan` envia `PATCH /plans/:id/reject` com corpo `{ rejectionReason: motivo }` e cabeçalho `Authorization: Bearer <token>` |
| RN02 — Motivo da rejeição de Plano de Tarefas é obrigatório | Atendido | `rejectPlan` lança `ApiError` quando `response.ok` for false (incluindo 400 quando o backend rejeita por motivo ausente) |

## Evidência do código

- `apps/web/src/features/auth/apiService.ts:352` — método `rejectPlan(planId: string, rejectionReason: string)`
- `apps/web/src/features/auth/apiService.ts:355-357` — `this.request('/plans/${planId}/reject', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rejectionReason }) })`
- `apps/web/src/features/auth/apiService.ts:33-37` — `request()` injeta `Authorization: Bearer <token>` lendo `localStorage.getItem('token')`
- `apps/web/src/features/auth/apiService.ts:363-377` — `try/catch` com `ApiError` para erro de rede (status: null) e `!response.ok` (incluindo 400)
- `apps/web/src/features/auth/apiService.test.ts` — `describe('rejectPlan')` com teste de caso de sucesso (verifica método, URL, verbo, cabeçalho, corpo) e teste de erro (verifica que `ApiError` é lançado quando `response.ok` for false)

## Conclusão

A implementação está conforme o `spec.md` para a Tarefa 1. Veredito: **APROVADO sem apontamentos**.