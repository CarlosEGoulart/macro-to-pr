# Parecer — Tarefa 3, rodada 1 — revisor-conformidade

Veredito: APROVADO

Apontamentos: nenhum.

Observações:
- Verificação de RED→GREEN feita por inspeção do diff (não foi possível rodar `npm run test --workspace=api` por restrição de shell nesta sessão): antes da alteração o service continha o comentário `// (Validação completa de CA2 — pacote inativo — fica para a Tarefa 3.)` e não lançava exceção para pacote inativo, portanto o teste do caso inativo falharia (RED); após a implementação o service lança `BadRequestException` antes de chamar o repositório, tornando o teste verde (GREEN).

Detalhamento dos critérios verificados contra o diff de `git diff b6a2a68`:

| Critério | Status | Evidência |
|---|---|---|
| Apenas `credits.service.ts` e seu spec alterados | ✅ | Diff toca somente `apps/api/src/modules/credits/credits.service.ts` e `apps/api/src/modules/credits/credits.service.spec.ts`. Nada de controller, repository, DTOs, migration, schema, app.module ou e2e. |
| Teste cobre pacote inexistente (NotFoundException) | ✅ | `credits.service.spec.ts:22-35` — `mockFindCreditPackageById.mockResolvedValue(null)` → `rejects.toThrow(NotFoundException)` e mensagem `'Pacote de créditos não encontrado.'` |
| Teste cobre pacote inativo (erro descritivo) | ✅ | `credits.service.spec.ts:38-55` — `active: false` → `rejects.toThrow(BadRequestException)` e mensagem `'Pacote de créditos inativo.'` |
| Service verifica `!creditPackage.active` | ✅ | `credits.service.ts:23-26` — `if (!creditPackage.active) { throw new BadRequestException('Pacote de créditos inativo. Escolha um pacote ativo.'); }` |
| Criação impedida quando inativo (repositório não chamado) | ✅ | Ambas as `it`s do spec assertam `expect(mockCreateCreditOrder).not.toHaveBeenCalled();`; no service o `throw` ocorre antes da chamada ao repositório. |
| Exceção informa o motivo | ✅ | Mensagens descritivas: `'Pacote de créditos não encontrado.'` e `'Pacote de créditos inativo. Escolha um pacote ativo.'` |

Não há apontamentos bloqueantes. A tarefa 3 está em conformidade com CA2 da `spec.md`.
