# Parede de Conformidade — Tarefa 4, rodada 1

**Veredito:** APROVADO

## Critérios verificados

| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA3 — Dado que uma Tarefa possui dependências ainda não atendidas, quando solicito sua execução, então a execução é impedida e sou informado quais dependências impedem seu início. | atendido | `apps/api/test/executions.e2e-spec.ts` — bloco `describe '... (CA3)'` |

## Apontamentos

Nenhum.

### Evidência de suporte

- O diff (contra `90f1323b16060395fbed3f375ba9b7156dea7548`) toca apenas `apps/api/test/executions.e2e-spec.ts`, adicionando um caso de e2e para CA3. Não houve alteração de service (a regra CA3 já existia da Tarefa 2).
- O cenário do teste isola CA3: Plano `Approved`, tarefa com saldo suficiente (5 créditos), e a única dependência com status `Pending` (não `Approved`).
- Asserções: `expect(400)`, `body.message` contém `'dependências não atendidas'` e o título específico da dependência bloqueadora, e `prisma.executionAttempt.count({ where: { taskId } }) === 0`.
- O service (somente leitura) já lança `BadRequestException` com `Execução impedida: dependências não atendidas - <títulos>` antes da transação que criaria a `ExecutionAttempt`.

Veredito: **APROVADO**.
