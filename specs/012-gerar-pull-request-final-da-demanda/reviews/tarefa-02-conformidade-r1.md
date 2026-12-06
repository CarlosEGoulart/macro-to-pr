# Parecer de Conformidade — Tarefa 2

**Veredito:** APROVADO

## Critérios verificados

| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA2 — pelo menos uma tarefa sem `ExecutionResult` aprovado impede a geração e informa quais tarefas impedem a conclusão | atendido | `apps/api/src/modules/demands/demands.service.ts` (validação) + `apps/api/test/demands.gerar-pr.e2e-spec.ts` (teste e2e) |
| 1. Teste integração chama `POST /demandas/:id/gerar-pr` com pelo menos uma tarefa sem resultado aprovado, espera 400 com lista de impedidoras | atendido | `apps/api/test/demands.gerar-pr.e2e-spec.ts` — `it('deve impedir...')`, `.post(.../gerar-pr)`, `.expect(400)`, assert em `body.tarefasImpedidoras` |
| 2. Regra percorre TODAS as tarefas e coleta as sem resultado aprovado (não para na primeira) | atendido | `apps/api/src/modules/demands/demands.service.ts` — `for (const task of demand.tasks)` + `tarefasImpedidoras.push(...)` sem `return`/`break` antecipado |
| 3. Exceção 400 inclui identificadores de TODAS as tarefas impedidoras | atendido | `apps/api/src/modules/demands/demands.service.ts` — `throw new BadRequestException({..., tarefasImpedidoras})` com a lista completa |
| 4. Teste RED → GREEN | atendido (GREEN verificado) | `npx vitest run --config ./vitest.config.e2e.ts test/demands.gerar-pr.e2e-spec.ts` → `Tests 2 passed (2)` |
| 5. Sem antecipação indevida de CA1, CA3, CA4, CA5, CA6 | atendido | Diff não cria PR no GitHub, não persiste referência, não trata idempotência, não trata falha de repositório, não verifica isolamento de dono; apenas validação CA2 + agregação de diffs condicionada à ausência de impedidoras |
| 6. Apenas `demands.service.ts` e o teste e2e tocados | atendido | `git diff 3ab200c` mostra somente esses dois arquivos |

## Apontamentos

Nenhum. O diff da Tarefa 2 atende integralmente ao CA2 transcrito da spec.md (linha 23): a validação percorre todas as tarefas do plano aprovado, coleta as que não possuem `ExecutionResult` aprovado, e lança um único `400` listando todas as impedidoras; o teste e2e chama o endpoint com uma tarefa impedidora, espera 400 e valida a lista; os testes passam (GREEN); não há toque em critérios de outras tarefas nem arquivos fora do escopo.

Sugestões (não bloqueantes, não entram na triagem a menos que promovidas): nenhuma relevante — a implementação está escota e coerente com o plano.
