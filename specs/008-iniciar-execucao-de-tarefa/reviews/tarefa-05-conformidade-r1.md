# Parecer de Conformidade — Revisor CA4 (UTF-SDD)

## Veredito: APROVADO

O teste e2E implementado cobre inteiramente o critério de aceitação **CA4**, isola corretamente o cenário, e o service já contém a regra e a mensagem exigidas. Não há apontamentos bloqueantes.

---

## Critérios verificados

| Critério | Situação | Onde |
|---|---|---|
| **CA4 — saldo insuficiente → execução impedida** | Coberto: o teste chama `POST /tarefas/:id/executar` com `amount: 0` e espera `400`. | `apps/api/test/executions.e2e-spec.ts` (linha 818: `.expect(400)`) |
| **CA4 — mensagem informando saldo insuficiente** | Coberto: o teste asserte que `response.body.message` casa com `/saldo insuficiente/i`. O service lança `BadRequestException` com a mensagem `'Saldo insuficiente para iniciar a execução. São necessários 1 crédito.'`. | Spec: `specs/.../spec.md` (linha 23) · Teste: linha 821 · Service: `apps/api/src/modules/executions/executions.service.ts` (linhas 75-77) |
| **CA4 — nenhuma ExecutionAttempt criada** | Coberto: o teste asserte `executionAttempt.count({ where: { taskId } }) === 0`. O service lança a exceção **antes** da transação que cria a `ExecutionAttempt` (linha 75 vs linha 84). | Teste: linhas 824-827 · Service: linhas 75-77 e 84 |
| **Isolamento — plano aprovado** | Coberto: `TaskPlanStatus.Approved` com `approvedAt` preenchido. | Teste: linhas 750-756 |
| **Isolamento — dependências atendidas** | Coberto: tarefa criada sem `TaskDependency` associada. | Teste: linhas 759-769 |
| **Isolamento — saldo como único impedimento** | Coberto: `CreditBalance.amount: 0` é o único atributo restritivo; plano aprovado e sem dependências. | Teste: linhas 771-774 |
| **Execução impedida ANTES de criar a tentativa** | Confirmado no service: o `throw` do saldo ocorre antes de `createExecutionAttempt`. | Service: linhas 75-77 (throw) e 84 (criação da attempt) |

---

## Apontamentos bloqueantes

**Nenhum.** Não há descumprimento do CA4, critério não coberto, nem teste que valide algo diferente do que declara.

---

## Sugestões não bloqueantes (opcionais)

1. O texto do CA4 no `spec.md` não menciona explicitamente a ausência de `ExecutionAttempt`, mas o teste adiciona essa verificação. Isso é um **reforço válido e coerente** (se a execução é impedida, não há tentativa), não um desvio — pode-se manter ou, se desejar, alinhar o texto do spec a esse comportamento.
2. O teste não diferencia a causa do `400` (saldo) de outras regras que também retornam `400`. Como o cenário isola plano aprovado e sem dependências, a única regra aplicável é a de saldo, então o `400` é implicitamente atribuído à CA4. Não é um bloqueio, mas um comentário no `it` explicando esse isolamento poderia ajudar a leitura futura.
3. Não há sugestão de correção de código; o serviço já está implementado e o teste apenas valida o comportamento existente.

---

## Conclusão

O bloco `describe('Executions (e2e) - POST /tarefas/:id/executar (CA4)', ...)` atende a todos os elementos do critério de aceitação CA4: impede a execução com `400`, informa que o saldo é insuficiente, e confirma que nenhuma `ExecutionAttempt` é persistida. O cenário isola corretamente o saldo como único impedimento (plano aprovado, dependências atendidas). O service `executions.service.ts` já contém a regra e a mensagem exigidas, lançando `BadRequestException` antes de criar a tentativa.

**Recomendação: aprovar a tarefa 5 (CA4) sem alterações.**
