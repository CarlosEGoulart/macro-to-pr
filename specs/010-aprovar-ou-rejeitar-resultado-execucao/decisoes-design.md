# Decisões de design — Issue #10 (US08 Aprovar ou rejeitar Resultado de execução)

Registradas durante o Passo 1 (Entendimento e Brainstorming), respondidas pelo usuário.

| # | Decisão | Detalhe |
|---|---------|---------|
| D1 | CA1 — novo status da Task após aprovar | `Approved` (idempotente se já aprovado) |
| D2 | CA2 — status das dependentes liberadas | `Eligible` (prontas para executar, não iniciam automaticamente) |
| D3 | CA3 — status da Task após rejeição | `Rejected` (terminal) |
| D4 | CA4 — caminho de isolamento | `ExecutionResult → ExecutionAttempt → Task → Demand → Project → developerId` |
| D5 | Pré-requisito — Revisão | Status `Completed` obrigatório para permitir decidir |
