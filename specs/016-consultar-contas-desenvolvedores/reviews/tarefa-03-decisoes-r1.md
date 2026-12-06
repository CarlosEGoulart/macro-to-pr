# Decisões — Tarefa 3, rodada 1

| # | Apontamento (resumo) | Parecer | Decisão | Justificativa |
| --- | --- | --- | --- | --- |
| 1 | Nenhum arquivo de produção alterado na Tarefa 3 (só o teste; controller já tinha @Roles antes) | conformidade | aceito | Diretiva do usuário: aceitar apontamentos e pedir correção. O plan.md prevê que a Tarefa 3 adicione @Roles ao controller; precisa fazer o ciclo RED → GREEN corretamente. |
| 2 | Teste primeiro (RED) não respeitado — teste passou imediatamente porque @Roles já existia | conformidade | aceito | Diretiva do usuário: aceitar apontamentos e pedir correção. O ciclo TDD exige escrever o teste antes (RED), ver falhar, depois adicionar a lógica. |
| 3 | CA2 comportamentalmente satisfeito, mas não entregue por esta tarefa (herdado) | conformidade | aceito | Diretiva do usuário: aceitar apontamentos e pedir correção. A Tarefa 3 deve realmente implementar a proteção no controller. |

## Resultado da triagem

Todos os três apontamentos foram **aceitos**. Com apontamentos aceitos na rodada de revisão 1, o fluxo volta ao **Passo 2** com um **implementador novo** (não o anterior), transcrevendo **apenas os apontamentos aceitos**. Não se repete o tutor (rodada 1 já foi explicada).

## Apontamentos a corrigir (rodada 2)

1. Remover temporariamente `@Roles(Role.Admin)` de `GET /developers` e `GET /developers/:id` em `developers.controller.ts` para fazer o teste CA2 falhar (RED).
2. Verificar que o teste falha (403 esperado, obtém 200).
3. Restaurar `@Roles(Role.Admin)` nos dois endpoints (GREEN).
4. Confirmar que o teste passa (403).
5. Arquivos a tocar: `apps/api/src/modules/developers/developers.controller.ts` (remoção temporária + restauração) e `apps/api/test/developers.isolation.e2e-spec.ts` (já existe, não alterar).
