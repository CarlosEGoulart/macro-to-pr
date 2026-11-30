# Plano — Issue #7

## Decisões técnicas

- O backend já possui os endpoints `PATCH /plans/:id/approve` e `PATCH /plans/:id/reject` implementados (tarefas 5 e 6 da issue #6), protegidos por `JwtAuthGuard` e documentados com Swagger (`@ApiBearerAuth`, `@ApiOperation`).
- O frontend `apiService.ts` já possui os métodos `approvePlan(planId)` e `rejectPlan(planId)`, mas `rejectPlan` **não envia o `rejectionReason`** no corpo da requisição (não obedece ao RN02). Precisa ser alterado para `rejectPlan(planId, rejectionReason)`, enviando `{ rejectionReason }` no corpo da requisição `PATCH /plans/:id/reject`.
- O frontend `DemandDetail.tsx` já possui os botões "Aprovar Plano" e "Rejeitar Plano", mas:
  - O botão de rejeitar chama `rejectPlan(id)` **sem solicitar o motivo** ao usuário (não obedece ao RN02). Precisa ser modificado para abrir um modal de confirmação com campo de texto obrigatório antes de chamar `rejectPlan(planId, rejectionReason)`.
  - O botão "Rejeitar Plano" só deve aparecer quando o plano estiver em status `Generated` (não aparece quando já foi aprovado ou rejeitado).
  - O botão "Aprovar Plano" só deve aparecer quando o plano estiver em status `Generated`.
  - Quando a Demanda está em `Draft` (sem plano gerado), deve aparecer o botão "Gerar primeiro plano" que chama `generatePlan(demandId)`.
  - Quando a Demanda está em `AwaitingNewPlan` (após rejeição), deve aparecer o botão "Gerar novo plano" que chama `generatePlan(demandId)`.
- Os testes e2e existentes já cobrem o fluxo de aprovar e rejeitar (tarefas 5 e 6 da issue #6), mas **devem ser verificados se cobrem**:
  - O envio do `rejectionReason` no corpo da requisição `PATCH /plans/:id/reject`
  - Que a `Demand` muda para `AwaitingNewPlan` após rejeição
  - Que o plano rejeitado permanece no histórico (não é sobrescrito) e aparece no "Histórico de Planos"

**Entidades envolvidas:** `TaskPlan` (status `Generated` → `Rejected`), `Demand` (status `AwaitingPlanApproval` → `AwaitingNewPlan`), `Task` (permanecem `Pending`).
**Contrato da API:** `PATCH /plans/:id/reject` com body `{ rejectionReason: string }` (obrigatório).
**Arquivos afetados:**
- `apps/web/src/features/auth/apiService.ts` — método `rejectPlan(planId, rejectionReason)`
- `apps/web/src/features/demands/DemandDetail.tsx` — modal de motivo de rejeição antes de chamar rejectPlan, botão "Gerar primeiro plano", botão "Gerar novo plano"
- `apps/web/src/features/demands/DemandDetail.test.tsx` — testes de componente para o fluxo de rejeição com motivo
- `apps/api/test/demands.e2e-spec.ts` — verificar se já cobre o envio do rejectionReason (caso contrário, adicionar)

## Tarefas

- [x] **Tarefa 1 — `apiService.ts`: método `rejectPlan(planId, rejectionReason)` envia o motivo no corpo**
  - Cobre: CA2, RN02 (motivo obrigatório)
  - Teste primeiro: unitário `apiService` — verifica que `rejectPlan(planId, motivo)` envia `PATCH /plans/:id/reject` com corpo `{ rejectionReason: motivo }` e cabeçalho `Authorization: Bearer <token>`; testa erro 400 quando motivo não enviado pelo backend
  - Arquivos previstos: `apps/web/src/features/auth/apiService.ts`, `apps/web/src/features/auth/apiService.test.ts`

- [x] **Tarefa 2 — `DemandDetail.tsx`: ativar o botão "Rejeitar Plano" com modal de motivo**
  - Cobre: CA2, RN02 (motivo obrigatório), CA4 (rejeitar plano)
  - Teste primeiro: teste de componente — o botão "Rejeitar Plano" só aparece quando o plano está em status `Generated`; clicar no botão "Rejeitar Plano" abre modal com campo de texto obrigatório para o motivo; enviar motivo vazio exibe erro de validação e não chama `rejectPlan`; enviar motivo válido chama `rejectPlan(planId, motivo)` e o plano vira `Rejected` com o motivo; botão "Aprovar Plano" chama `approvePlan(planId)` sem motivo; quando não há plano, aparece botão "Gerar primeiro plano" chamando `generatePlan(demandId)`; quando a Demanda está em `AwaitingNewPlan`, aparece botão "Gerar novo plano" chamando `generatePlan(demandId)`
  - Arquivos previstos: `apps/web/src/features/demands/DemandDetail.tsx`, `apps/web/src/features/demands/DemandDetail.test.tsx`

- [x] **Tarefa 3 — Verificar e complementar testes e2e para aprovar/rejeitar plano**
  - Cobre: CA1 (aprovar), CA2 (rejeitar com motivo), CA3 (não iniciar execução após aprovar), CA4 (isolação de dados)
  - Teste primeiro: e2e `PATCH /plans/:id/approve` — 200 com plano `Approved`, Demanda → `PlanApproved`, tarefas → `Eligible`; sem token → 401; plano inexistente → 404; outro desenvolvedor → 403; plano já aprovado → 400
  - Teste primeiro: e2e `PATCH /plans/:id/reject` — 200 com plano `Rejected` com `rejectionReason` persistido no objeto retornado, `Demand` muda para `AwaitingNewPlan`; sem motivo → 400 (RN02); sem token → 401; plano inexistente → 404; outro desenvolvedor → 403; plano já rejeitado → 400 (não pode rejeitar duas vezes)
  - Arquivos previstos: `apps/api/test/demands.e2e-spec.ts` (verificar suítes existentes)

## Critérios sem tarefa

-

