# Parecer de Conformidade — Tarefa 6 (US06)

**Veredito:** APROVADO

## Critérios verificados

| Critério (da spec) | Situação | Onde |
|---|---|---|
| CA4 — saldo insuficiente: execução impedida e desenvolvedor informado (linha 23) | atendido | `apps/api/src/modules/executions/executions.service.ts:69-76` (lança `BadRequestException` com mensagem de saldo insuficiente); `apps/api/test/executions.e2e-spec.ts:652-829` (espera 400, mensagem `/saldo insuficiente/i`, nenhuma `ExecutionAttempt` criada) |
| CA4 — débito só ocorre com saldo suficiente (parte da Tarefa 6 do `plan.md`) | atendido | `executions.service.ts:70-76` (saldo validado antes de chamar o repository); `executions.repository.ts:209-231` (`iniciarExecucaoComDebito` debita dentro de transação); `test/executions.e2e-spec.ts:1016-1071` (saldo 5 → 4, `creditConsumed=1`, movimento de débito) |
| CA6 — falha registrada quando a tentativa termina (status `Failed`, `failureReason`, `creditRefunded=1`) (linha 25) | atendido | `executions.repository.ts:244-299` (`finalizarAttemptComoFalhaComReembolso`); `executions.controller.ts:38-63` (endpoint `POST /tarefas/:id/finalizar-falha`); `test/executions.e2e-spec.ts:1073-1096` |
| CA6 — reembolso do crédito consumido | atendido | `executions.repository.ts:285-296` (incrementa `CreditBalance` + `CreditMovement` type=`Credit` source=`Refund`); `test/executions.e2e-spec.ts:1098-1114` |
| CA6 — nenhum `ExecutionResult` criado quando a tentativa falha | atendido | `executions.repository.ts:244-299` (não cria `ExecutionResult`); `test/executions.e2e-spec.ts:1116-1120` (`executionResult.findFirst` → `null`) |
| Isolamento do cenário: plano aprovado, dependências atendidas, saldo suficiente | atendido | `test/executions.e2e-spec.ts:949-973` (plano `Approved`, tarefa sem dependências, `amount: 5`); `executions.service.ts:50-67` (valida plano e dependências antes do saldo); isolamento por `developerId` do JWT em `executions.controller.ts:49` e `executions.repository.ts:258-267` |

## Apontamentos bloqueantes

**Nenhum.**

Evidência do não-bloqueio: CA4 e CA6 — os únicos critérios de aceite ligados a esta tarefa (spec.md linhas 23 e 25; plan.md linha 62) — estão implementados no serviço/repository/controller e cobertos por testes e2e que validam exatamente o que declaram (impedimento com saldo insuficiente, débito com saldo suficiente, falha registrada com motivo, reembolso, ausência de `ExecutionResult`). Não há critério da tarefa não implementado, não há teste que valide o que não declara, não há termo divergente do glossário de `docs/architecture.md` e não há escopo inflado que importe (o endpoint `finalizar-falha` é o meio pelo qual CA6 é materializado; a spec diz "quando ela termina" sem prescrever o mecanismo).

Nota de execução: o comando de teste (`npx vitest run --config ./vitest.config.e2e.ts test/executions.e2e-spec.ts`) não pôde ser executado neste ambiente (restrição de shell), portanto a validação é estática. A análise de código indica que o teste está bem formado e assertivo, mas não houve confirmação dinâmica de que ele passa.

## Sugestões não bloqueantes

1. **Mecanismo de timeout/abandono** — a spec.md (seção "Abandono no meio", linhas 35-37) descreve um mecanismo de timeout que marca tentativas travadas como falhadas e reembolsa (`creditRefunded`). A implementação expõe o reembolso via endpoint manual (`finalizar-falha`), mas não automatiza o timeout de abandono. Não é critério de aceite desta tarefa nem consta do `plan.md`, mas a spec o menciona; avalie se pertence a outra tarefa/issue.
2. **Teste CA4 não afirma explicitamente a ausência de débito/movimento** — valida impedimento (400), mensagem e nenhuma `ExecutionAttempt`, mas não afirma que o saldo permaneceu inalterado nem que nenhum `CreditMovement` de débito foi criado. É decorrente do código, não explícito no teste.
3. **Contrato de resposta de `finalizarFalha`** — o controller retorna apenas `id, taskId, status, startedAt, creditConsumed`; não devolve `failureReason`, `finishedAt` nem `creditRefunded`. O teste valida esses campos via banco, não pelo corpo HTTP.
4. **Condição de corrida no saldo** — `executarTarefa` lê o saldo fora da transação (`executions.service.ts:70-72`) e debita dentro dela; sob concorrência, dois pedidos poderiam passar na validação de saldo. Não afeta CA4/CA6 em uso de usuário único.

## Conclusão

A Tarefa 6 implementa integralmente CA4 (saldo insuficiente impede a execução e informa o motivo; débito somente com saldo suficiente) e CA6 (falha registrada com `failureReason`, `creditRefunded=1`, reembolso do crédito e nenhum `ExecutionResult` encaminhado). O cenário de teste isola corretamente pré-requisitos (plano aprovado, dependências atendidas, saldo suficiente) e valida a ausência de `ExecutionResult` na falha. Não há apontamentos bloqueantes nos critérios de aceite da tarefa. O veredito é **APROVADO**, sujeito à confirmação dinâmica dos testes quando o ambiente permitir sua execução.
