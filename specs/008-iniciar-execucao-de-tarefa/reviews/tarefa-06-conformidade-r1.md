# Parecer de Conformidade — Tarefa 6

**Veredito:** APROVADO

## Critérios verificados

| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA4 — Saldo insuficiente impede execução e informa saldo insuficiente | atendido | `apps/api/src/modules/executions/executions.service.ts:70-76` |
| CA4 (parte da T6) — Saldo suficiente é requisito para débito | atendido | `executions.service.ts:70-76` + `executions.repository.ts:205-227` |
| CA6 — Falha registrada (status `Failed`, `failureReason`, `finishedAt`, `creditRefunded=1`) | atendido | `executions.repository.ts:271-279` |
| CA6 — Reembolso de crédito (saldo restaurado + `CreditMovement` type=Credit/source=Refund) | atendido | `executions.repository.ts:281-292` |
| CA6 — Nenhum `ExecutionResult` criado quando a tentativa falha | atendido | `executions.repository.ts` (ausente no caminho de falha) |
| Isolamento: `developerId` vem do JWT (`@CurrentUser`), nunca do corpo da requisição | atendido | `executions.controller.ts:46-55`, `service.ts:39-48`, `repository.ts:253-263` |
| Cenário de isolamento: plano aprovado, dependências atendidas, saldo suficiente | atendido | `service.ts:50-76` (validações em sequência antes do débito) |

## Apontamentos bloqueantes

Nenhum.

- CA4 está implementado: com `amount < 1` (ou saldo ausente), `executarTarefa` lança `BadRequestException` com mensagem de saldo insuficiente e nenhuma `ExecutionAttempt` é criada.
- CA6 está implementado: `finalizarAttemptComoFalhaComReembolso` marca a tentativa como `Failed`, registra `failureReason`, define `creditRefunded=1`, reembolsa o saldo, registra movimento de estorno e **não** cria `ExecutionResult`.
- Os testes e2e correspondentes validam exatamente o que declaram (CA4: 400 + mensagem + zero attempts; CA6: débito 5→4, falha com reembolso 4→5, movimento de crédito, `executionResult` nulo).
- Não há comportamento implementado que a spec não pedisse para esta tarefa; terminologia do código está alinhada ao glossário de `docs/architecture.md`.

## Sugestões não bloqueantes

1. **Cobertura do CA4 com saldo ausente:** o teste CA4 (linhas 814-829) testa apenas `amount: 0`. O código também trata `!balance` (sem registro `CreditBalance`), mas esse caso não é coberto por teste.
2. **Inconsistência na leitura do corpo da resposta:** o teste CA1 usa `response.body.data ?? response.body` (linha 206), enquanto o teste CA6 usa `response.body.data` sem fallback (linhas 1028 e 1080). Se o `ResponseInterceptor` (ID10) envolver sempre como `{ data, ... }`, funciona; se não, o CA6 quebra enquanto o CA1 não. Recomendado padronizar.
3. **`plan.md` não atualizado:** as Tarefas 6 e 8 ainda estão marcadas como `[ ]` no plano, embora a implementação cubra ambas. É apenas um problema de rastreamento do plano, não de conformidade com a spec.
4. **Divergência do plan.md quanto a arquivos:** o plan.md da Tarefa 6 prevê `apps/api/src/modules/credits/` para saldo e movimentação, mas o código coloca essas operações no `executions.repository.ts`. Não é descumprimento do `spec.md`, apenas do planejamento de arquivos.

## Conclusão

A Tarefa 6 (débito de crédito ao iniciar + reembolso se falhar) atende integralmente a CA4 (saldo insuficiente bloqueia a execução com mensagem clara) e CA6 (falha registrada com `failureReason`, crédito reembolsado e nenhum `ExecutionResult` gerado). O cenário de isolamento está correto: plano aprovado, dependências atendidas e saldo suficiente são validados antes de qualquer débito, e o `developerId` provém exclusivamente do token JWT. Não há apontamentos bloqueantes. O veredito é **APROVADO**.
