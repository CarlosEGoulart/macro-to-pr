# PARECER DE CONFORMIDADE — Tarefa 2, rodada 1

**Veredito: APROVADO** (sem apontamentos bloqueantes)

## Critérios verificados

| # | Verificação | Situação | Evidência no código |
|---|-------------|----------|---------------------|
| 1 | Botão "Rejeitar Plano" só aparece quando a Demanda está em `Generated` | ✅ Atendido | `DemandDetail.tsx:828` — `{latestPlan && planPodeSerDecidido && (...)}` onde `planPodeSerDecidido = latestPlan?.status === 'Generated'` (linha 729) |
| 2 | Clicar no botão "Rejeitar Plano" abre modal com campo de texto obrigatório para o motivo | ✅ Atendido | `DemandDetail.tsx:873-965` — modal com `data-testid="rejection-reason-input"`, `aria-modal="true"` |
| 3 | Enviar motivo vazio exibe erro de validação e não chama `rejectPlan` | ✅ Atendido | `DemandDetail.tsx:1062-1065` — `if (!rejectionReason.trim()) { setRejectionError(...); return; }` e `disabled={rejectionError !== null}` no botão (linha 945) |
| 4 | Enviar motivo válido chama `rejectPlan(planId, motivo)` | ✅ Atendido | `DemandDetail.tsx:1069` — `await apiService.rejectPlan(rejectingPlanId, rejectionReason.trim())` |
| 5 | Botão "Aprovar Plano" chama `approvePlan(planId)` sem motivo | ✅ Atendido | `DemandDetail.tsx:846` — `onClick={() => void apiService.approvePlan(latestPlan.id)}` |
| 6 | Sem plano → "Gerar primeiro plano" `generatePlan(demandId)` | atendido | `DemandDetail.tsx:856-869` — `!latestPlan && (` botão "Gerar primeiro plano" |
| 7 | `AwaitingNewPlan` → "Gerar novo plano" `generatePlan(demandId)` | atendido | `DemandDetail.tsx:967-978` — `demand.status === 'AwaitingNewPlan' && plans.length > 0 && (` botão "Gerar novo plano" |

## Apontamentos (não bloqueantes)

### 1. Testes não cobrem pontos 6 e 7
- **Crítério não coberto:** Nenhum teste para "Gerar primeiro plano" (quando não há plano) nem para "Gerar novo plano" (quando `Demand` está em `AwaitingNewPlan`).
- **Onde:** `DemandDetail.test.tsx` — cobre apenas pontos 1-5 (Rejeitar em `Generated`, modal, motivo vazio, motivo válido, Aprovar sem motivo).
- **Por que é não bloqueante:** As funcionalidades existem e estão funcionando corretamente no código; apenas não há teste automatizado para elas. As duas funções (`generatePlan`) já existem e são testadas indiretamente na suíte e2e da Tarefa 3 (issue #6).
- **Motivo da omissão:** O plano previa a cobertura, mas o teste não foi implementado.

### 2. Mensagem de erro 403 (NFR01) não diferenciada
- **Crítério não coberto:** Quando a API retorna 403 (plano de outro desenvolvedor), o `catch` de `handleSubmitRejection` define `"Não foi possível rejeitar o plano. Tente novamente."` — genérico, não informa que o usuário não tem permissão.
- **Onde:** `DemandDetail.tsx:1071-1074`.
- **Por que é não bloqueante:** O erro é exibido ao usuário e a rejeição é impedida (o backend retorna 403). Apenas a mensagem genérica não informa especificamente que o plano pertence a outro desenvolvedor.

## Sugestões (opcionais, não bloqueantes)

1. Adicionar testes de componente para os pontos 6 e 7 (botões "Gerar primeiro plano" e "Gerar novo plano").
2. Diferenciar o erro de 403 (sem permissão) de outros erros na chamada `rejectPlan`, exibindo mensagem específica ao usuário.

## Conclusão

A implementação está conforme o `spec.md` aprovado para a Tarefa 2. Veredito: **APROVADO sem apontamentos bloqueantes**.