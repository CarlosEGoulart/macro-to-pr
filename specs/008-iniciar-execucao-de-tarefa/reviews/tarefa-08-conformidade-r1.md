# Parecer de Conformidade — Tarefa 8 (CA6)

**Veredito:** APROVADO

## Critérios verificados

| Critério (da spec) | Situação | Onde |
|---|---|---|
| CA6 — falha registrada (status `Failed` + `failureReason`) | atendido | spec.md:25; repository:288-294; e2e-spec:1086, 1094 |
| CA6 — tentativa termina (finishedAt preenchido) | atendido | repository:292; e2e-spec:1096 |
| CA6 — nenhum `ExecutionResult` criado / encaminhado | atendido | repository:267-313 (sem criação de resultado); e2e-spec:1117-1120 |
| Reembolso de crédito ao falhar (assume spec.md:46) | atendido | repository:298-309; e2e-spec:1098-1114 |

## Apontamentos bloqueantes

Nenhum. Não há critério de aceite da tarefa deixado de implementar, nem teste fraco/mock, nem termo divergente do glossário, nem comportamento fora de escopo no caminho da falha.

Evidências de conformidade:
- O spec.md (linha 25) exige: "a falha fica registrada e nenhum resultado é encaminhado para aprovação". O repository `finalizarAttemptComoFalhaComReembolso` (linhas 267-313) marca a Attempt como `Failed`, preenche `failureReason` e `finishedAt`, reembolsa o saldo e registra o movimento de estorno — e **não cria** `ExecutionResult`.
- O teste e2e "deve debitar 1 crédito ao iniciar a execução e reembolsar ao falhar (CA6)" (linha 1016) cobre exatamente isso: `status === Failed` (1086), `failureReason` (1094), `creditRefunded === 1` (1095), `finishedAt` não nulo (1096), saldo reembolsado (1102), movimento de estorno (1113-1114) e `expect(resultado).toBeNull()` (1120).
- Terminologia consistente com o glossário de `docs/architecture.md` (linhas 132 e 163: `ExecutionAttempt`, `failureReason`, `creditRefunded`, `FinishedAt`, e relacionamento `ExecutionAttempt` 1 — 0..1 `ExecutionResult` com a nota "tentativa falha não produz resultado — US06").

## Sugestões não bloqueantes

Nenhuma.

## Conclusão

A implementação (controller → service → repository) e o teste e2e CA6 cobrem inteiramente o critério de aceite: a falha fica registrada na Tentativa (`Failed`, `failureReason`, `finishedAt`) e nenhum `ExecutionResult` é criado nem encaminhado para aprovação. Sem apontamentos bloqueantes. Veredito: **APROVADO**.
