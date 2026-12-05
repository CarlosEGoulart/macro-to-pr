# Parecer de Conformidade — Tarefa 9 (US06 — Isolamento / CA1–CA6)

**Veredito:** APROVADO

## Critérios verificados

| Critério (da spec / tarefa) | Situação | Onde |
| --- | --- | --- |
| Princípio de isolamento se aplica a todos os CA1–CA6 (desenvolvedor não executa tarefa de outro) | atendido | `specs/008-iniciar-execucao-de-tarefa/spec.md` (CA1–CA6, linhas 20-25); `docs/prd.md` NFR01 "Isolamento de dados" (linha 431); implementado em `apps/api/src/modules/executions/executions.service.ts:41-49` |
| Cenário isola corretamente: A dono, B não-dono tenta executar tarefa de A com token de B → impedimento 403 | atendido | `apps/api/test/executions.e2e-spec.ts:1390-1650` (bloco Isolamento); `it` em 1636-1640 |
| Nenhum `ExecutionAttempt` criada quando o desenvolvedor não é dono | atendido | `apps/api/test/executions.e2e-spec.ts:1645-1648` (`count === 0` para `taskIdA`) |

## Apontamentos bloqueantes

Nenhum.

- O critério de aceite de isolamento **está implementado**: `executions.service.ts:41-49` é uma cláusula de guarda executada **antes** das verificações de plano (52-56), dependências (59-68) e crédito (71-77), ou seja, o isolamento é pré-requisito para todos os CA1–CA6.
- O critério **está testado**: o bloco e2e cria o desenvolvedor A (dono) e o desenvolvedor B (não-dono), cada um com seu próprio JWT, projeto/demanda/plano/tarefa e saldo; B chama `POST /tarefas/${taskIdA}/executar` com o token de B, espera `403` (linha 1640) e afirma que nenhuma `ExecutionAttempt` existe para `taskIdA` (`count === 0`, linhas 1645-1648).
- Não há critério de aceite descoberto, nem teste que deixe de validar o que declara, nem evidência de que o teste não passe (a lógica do teste é coerente com a implementação; o CA1 vizinho confirma que a relação `task → demand → project → developerId` é carregada, então o 403 de B decorre realmente da mismatching de titularidade).
- Terminologia consistente com o glossário: `Tentativa de execução` = `ExecutionAttempt` (`docs/architecture.md:132`), sem divergência.

## Sugestões não bloqueantes

1. **Assertar o conteúdo da mensagem de erro de isolamento.** O teste verifica `statusCode === 403` e `count === 0`, mas não inspeciona `response.body.message`. Os blocos CA2/CA3/CA4 já afirmam o conteúdo da mensagem (ex.: `toContain('plano de tarefas não está aprovado')`). Acrescentar algo como `expect(response.body.message).toContain('permissão')` provaria que o 403 vem especificamente da regra de isolamento e não de um 403 genérico de autenticação. (`executions.e2e-spec.ts:1642`)

2. **Verificar que o saldo do desenvolvedor B não foi debitado.** Além de `count === 0` de `ExecutionAttempt`, afirmar que o `CreditBalance` de B permaneceu inalterado daria certeza de que nenhum efeito colateral (débito/movimentação) ocorreu antes da cláusula de guarda. (No serviço, o débito só ocorre na linha 80, depois do isolamento em 41-49.)

3. **Cobrir isolamento combinado com outra CA (reforçar "aplica-se a todos os CA1–CA6").** O teste atual valida isolamento com todas as outras condições satisfeitas (plano aprovado, sem dependências, saldo suficiente). Um caso adicional (ex.: não-dono + plano não aprovado → `403`, não `400`) confirmaria que o isolamento tem precedência sobre CA2/CA3/CA4, como implementado na ordem do serviço (linhas 41-49 antes de 52-77).

## Conclusão

A tarefa 9 está em conformidade com o `spec.md`: o princípio de isolamento está implementado como cláusula de guarda em `executions.service.ts:41-49` (antes das verificações de plano, dependências e crédito) e há um teste e2e dedicado no qual o desenvolvedor B (não-dono) tenta executar a tarefa do desenvolvedor A com seu próprio token, recebe `403` e nenhuma `ExecutionAttempt` é criada (`count === 0`). Não há apontamentos bloqueantes. O veredito é **APROVADO**, com sugestões não bloqueantes para fortalecer a asserção da mensagem, a ausência de débito lateral e a cobertura do isolamento com precedência sobre as demais CAs.
