# Parecer de Conformidade — Tarefa 6

**Veredito:** APONTAMENTOS

## Critérios verificados

| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA6 — impedir a geração de PR de demanda de outro desenvolvedor e informar que não tem permissão | atendido (comportamento) | `apps/api/src/modules/demands/demands.service.ts:206-211` (isolamento pré-existente, não no diff); teste `apps/api/test/demands.ca6-isolamento-outro-dev.e2e-spec.ts` |
| Não regressão CA1–CA5 | atendido | `demands.gerar-pr`, `demands.ca3-referencia-pr`, `demands.ca4-pr-ja-existe`, `demands.ca5-falha-repositorio` — 5 passed |

## Apontamentos

1. **Teste primeiro (RED) não respeitado.** O `plan.md` exige que o teste falhe antes da verificação de dono existir ("Falha antes da verificação de dono existir"). A verificação de dono já estava presente na linha de base `808c97fa...` (`demands.service.ts:206-211`) e não é introduzida por esta tarefa, de modo que o teste nunca esteve RED neste escopo. O diff acrescenta apenas o teste sobre uma implementação que já existia.
   - Critério violado: `plan.md`, Tarefa 6, "Teste primeiro".
   - Evidência: `git diff 808c97fa5b44b80c4aeeba90b529ce8dbc2c83b6` contém apenas o novo arquivo de teste; `demands.service.ts` não aparece no diff, mas já contém o isolamento nas linhas 206-211 (`throw new ForbiddenException('Você não tem permissão para gerar o PR desta demanda.')`).

2. **Arquivo previsto não utilizado.** O `plan.md` lista como único arquivo previsto da Tarefa 6 `apps/api/src/modules/demands/demands.service.ts` (verificação de dono da demanda). Este arquivo não foi modificado pelo diff da tarefa. O único arquivo presente no diff é o teste, que não consta da lista de arquivos previstos desta tarefa.
   - Critério violado: `plan.md`, Tarefa 6, "Arquivos previstos".
   - Evidência: `git diff --stat 808c97fa5b44b80c4aeeba90b529ce8dbc2c83b6` mostra 1 arquivo alterado (o teste); `demands.service.ts` ausente.

## Nota sobre o comportamento de CA6

O comportamento em si está correto: `gerarPullRequestFinal` lança `ForbiddenException` (mapeado para HTTP 403 pelo NestJS) com a mensagem "Você não tem permissão para gerar o PR desta demanda." quando `demand.project.developerId !== developerId`, e o teste valida exatamente 403 com `body.message` contendo "não tem permissão". Os 6 testes (CA6 + CA1–CA5) passam. Os apontamentos acima são de processo/método (TDD RED e arquivos previstos), não de comportamento da funcionalidade.

---

## Resumo das evidências coletadas

- **Diff contra `808c97fa5b44b80c4aeeba90b529ce8dbc2c83b6`**: 1 arquivo, 249 inserções — apenas o teste novo `apps/api/test/demands.ca6-isolamento-outro-dev.e2e-spec.ts`. `demands.service.ts` não está no diff.
- **Execução dos testes** (`cd apps/api && npx vitest run --config ./vitest.config.e2e.ts demands.ca6-isolamento-outro-dev demands.gerar-pr demands.ca3-referencia-pr demands.ca4-pr-ja-existe demands.ca5-falha-repositorio`): 5 test files passed, 6 tests passed, 4.36s.
- **Conteúdo de `demands.service.ts`** (linha de base, não alterado pela tarefa): linhas 206-211 isolam por dono da demanda, lançando `ForbiddenException` com mensagem contendo "não tem permissão"; linha 187 documenta "Valida isolamento: apenas o dono da Demanda pode gerar o PR."

Conclusão: CA6 está comportamentalmente atendido e não há regressão de CA1–CA5, mas a tarefa descumpre o método exigido (não houve RED porque o isolamento já existia antes da tarefa, e o único arquivo previsto — `demands.service.ts` — não foi tocado). Veredito: APONTAMENTOS.
