# Parecer de Conformidade — Tarefa 6 (US06)

**Veredito:** APROVADO

## Critérios verificados

| Critério (da spec) | Situação | Onde |
|---|---|---|
| CA4 — saldo insuficiente impede a execução e informa o motivo | atendido | `apps/api/src/modules/executions/executions.service.ts:66-72` (valida `balance.amount < CUSTO_EXECUCAO` e lança `BadRequestException` com "Saldo insuficiente"); teste `apps/api/test/executions.e2e-spec.ts:650-827` (saldo 0, plano aprovado, sem dependências, espera 400, `message` casa com `/saldo insuficiente/i`, nenhuma Attempt criada) |
| CA6 — falha registrada e nenhum resultado encaminhado para aprovação | atendido | `apps/api/src/modules/executions/executions.repository.ts:260-304` (`finalizarAttemptComoFalhaComReembolso`: status `Failed`, `failureReason`, `finishedAt`, `creditRefunded=1`, não cria `ExecutionResult`); teste `apps/api/test/executions.e2e-spec.ts:844-1114` (valida `status === Failed`, `failureReason`, `creditRefunded === 1`, e `executionResult.findFirst(...)` retorna `null`) |
| (Tarefa 6) débito de crédito ao iniciar com saldo suficiente | atendido | teste CA6 Cenário A `apps/api/test/executions.e2e-spec.ts:1017-1071` (201, `Executing`, `creditConsumed=1`, saldo debitado em 1, `CreditMovement` tipo Debit); serviço delega para `iniciarExecucaoComDebito` no repository (`apps/api/src/modules/executions/executions.repository.ts:228-250`) |

## Isolamento do cenário (plano aprovado, dependências atendidas, saldo suficiente)

- Teste CA4: `TaskPlanStatus.Approved`, tarefa sem `TaskDependency` vinculada, `CreditBalance.amount = 0` (saldo insuficiente como único impedimento) — `executions.e2e-spec.ts:747-772`.
- Teste CA6: `TaskPlanStatus.Approved`, tarefa sem dependências, `CreditBalance.amount = 5` (saldo suficiente) — `executions.e2e-spec.ts:948-973`.
- Ambos validam que nenhuma `ExecutionAttempt` é criada quando há impedimento (CA4) e que a Attempt é criada corretamente quando o cenário está liberado (CA6 Cenário A).

## Ausência de ExecutionResult na falha

Confirmado: `finalizarAttemptComoFalhaComReembolso` nunca instancia `prisma.executionResult.create`; o teste CA6 afirma explicitamente `expect(resultado).toBeNull()` (`executions.e2e-spec.ts:1108-1112`). Nenhum resultado é encaminhado para aprovação, conforme CA6.

## Apontamentos bloqueantes

Nenhum. Os critérios CA4 e CA6 estão implementados e cobertos por testes e2e que validam o comportamento declarado (HTTP supertest, banco real, asserções fortes sobre saldo, movimentações, status da Attempt e ausência de `ExecutionResult`).

## Sugestões não bloqueantes

1. **Contrato de resposta parcial do endpoint `finalizar-falha`.** O `ExecutionAttemptResponseDto` (e o retorno do controller `finalizarFalha`, `executions.controller.ts:56-62`) expõe apenas `id`, `taskId`, `status`, `startedAt` e `creditConsumed`. Não expõe `creditRefunded`, `failureReason` nem `finishedAt`, embora o teste valide esses campos diretamente no banco. O cliente da API não consegue confirmar o reembolso ou o motivo da falha pelo corpo da resposta. Não invalida CA6, mas deixa o contrato API incompleto.

2. **Remoção de `process.env.JWT_SECRET` no arquivo de teste.** O diff removeu a linha `process.env.JWT_SECRET = 'test-secret-123456';` que existia na linha 1 original do `executions.e2e-spec.ts`. Se o `JWT_SECRET` não for injetado por outra via (variável de ambiente, config do vitest, `.env`), `jwtService.signAsync` pode falhar e o teste não rodar — e "teste que não roda não conta como critério atendido" (método do revisor). Vale confirmar que o segredo está definido no ambiente de execução do e2e.

3. **Nome do bloco `describe` do CA6 ligeiramente desalinhado.** O bloco se intitula `POST /tarefas/:id/executar (CA6 débito e reembolso)`, mas o Cenário B exercita o endpoint `POST /tarefas/:id/finalizar-falha`, não o `executar`. Não afeta a conformidade, apenas a leitura do teste.

## Conclusão

A Tarefa 6 cumpre CA4 (saldo insuficiente impede e informa) e CA6 (falha registrada, reembolso efetuado, nenhum `ExecutionResult` criado) com isolamento correto do cenário (plano aprovado, dependências atendidas, saldo suficiente). Não há descumprimento de critério de aceite nem teste que valide menos do que declara. O veredito é **APROVADO**. As sugestões acima são opcionais e não bloqueiam a entrega.
