# Decisões — Tarefa 1, rodada 1

| # | Apontamento (resumo) | Parecer | Decisão | Justificativa |
|---|---|---|---|---|
| 1 | `TaskPlan` faltando campos `approvedAt?` e `rejectedAt?` | conformidade | aceito | Os campos estão previstos no spec de implementação (`specs/006-gerar-plano-de-tarefas/spec.md`, Notas de implementação) e no `architecture.md` (linha 138 do glossário). São necessários para o fluxo de aprovação/rejeição de plano (US05, Tarefas 5/6 do plan.md). Corrigir agora evita uma alteração de schema posterior. |
| 2 | `TaskPlan` faltando campos `approvedAt?` e `rejectedAt?` | código | aceito | Mesmo desvio apontado pelo revisor de código. O architecture.md (glossário linha 138 e diagrama Mermaid linhas 302-303) prevê esses campos. Adicionar agora mantém o schema integralmente conforme o architecture.md. |
