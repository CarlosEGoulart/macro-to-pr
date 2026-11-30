# Parecer — Tarefa 5, rodada 1 — revisor-conformidade

Veredito: APROVADO

Apontamentos (se houver):
- Nenhum.

Observações:
- O diff altera exatamente 5 arquivos, todos previstos pela tarefa: `credits.controller.ts`, `credits.repository.ts` (ajuste mínimo), `credits.service.ts`, `credits.service.spec.ts` e `credits.e2e-spec.ts`. Não há alteração fora de escopo (DTOs, migration, schema.prisma, app.module, frontend). Evidência: `git diff 5700dce --stat`.
- `developerId` vem exclusivamente de `@CurrentUser()` (JWT), nunca do `@Body()` — em `credits.controller.ts:34` (create) e `credits.controller.ts:51` (findOne), o `developerId` é injetado via `@CurrentUser()`; o corpo recebe apenas `packageId`. Impossibilita criar um pedido em nome de outro desenvolvedor (CA4 na criação).
- Endpoint `GET /credit-orders/:id` adicionado — `credits.controller.ts:42-53`, `@Get(':id')` → `findOne(id, developerId)` → `creditsService.getCreditOrder(id, developerId)`. Necessário para testar isolamento via HTTP.
- Serviço filtra por propriedade e lança exceção — `credits.service.ts:52-66`, `getCreditOrder` chama `findCreditOrderById(id, developerId)`; se retornar `null` (pedido de outro dev), lança `NotFoundException('Pedido de créditos não encontrado ou você não tem permissão para acessá-lo.')`.
- Repository filtra por `developerId` no banco — `credits.repository.ts:27-31`, `findCreditOrderById` usa `prisma.creditOrder.findUnique({ where: { id, developerId } })`.
- Teste e2e confirma isolamento → 404 — `credits.e2e-spec.ts`, teste "deve retornar 404 ao tentar acessar um Pedido de outro desenvolvedor (CA4)": cria pedido como dev A, então `GET /credit-orders/:id` com token do dev B espera `404`.
- Teste unitário confirma isolamento → `NotFoundException` — `credits.service.spec.ts`, teste "deve lançar NotFoundException quando o pedido pertence a outro desenvolvedor (isolamento CA4)": mock do repositório retorna `null`, espera `NotFoundException` e verifica que `findCreditOrderById` foi chamado com `(orderId, outroDeveloperId)`.
- Red→Green não pôde ser confirmado por execução (ambiente bloqueia binários node/npm/npx/vitest), mas por análise do diff o ciclo é válido: antes da tarefa não existiam `getCreditOrder`, `findCreditOrderById`, o endpoint `GET` nem os testes de isolamento (RED); após a implementação, service/repositorio/controller e testes estão coerentes e deveriam passar (GREEN).

Não há apontamentos bloqueantes. O implementado atende ao que a `spec.md` pediu para CA4 e ao escopo da Tarefa 5.
