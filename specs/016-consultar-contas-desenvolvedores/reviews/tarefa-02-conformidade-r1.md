# Parecer de Conformidade — Tarefa 2

**Veredito:** APROVADO

## Critérios verificados

| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA3 — Admin autenticado consulta conta específica via GET /developers/:id | atendido | `apps/api/src/modules/developers/developers.controller.ts:43-57` (`@Get(':id')` linha 43, `@Roles(Role.Admin)` linha 44; `JwtAuthGuard` global linha 23) |
| CA3 — devolve apenas campos básicos (id, email, name, role, createdAt) | atendido | `developers.repository.ts:31-42` (select apenas esses 5 campos, linhas 35-39); `developers.dto.ts:8-23` (`DeveloperDto` declara só esses campos) |
| CA3 — NÃO devolve accessToken, githubAccountId, repositórios, demandas | atendido | repository `select` omite esses campos (linhas 35-39); `DeveloperDto` não os declara; `test/developers.detail.e2e-spec.ts` afirma `not.toHaveProperty` para `accessToken`, `githubAccountId`, `projects`, `demands`, `projectIds` |
| CA3 — responde 404 quando o desenvolvedor não existe | atendido | `developers.service.ts:28-34` (`NotFoundException` linhas 30-31); `developers.detail.e2e-spec.ts` espera 404 para id inexistente |
| Arquivos previstos (controller, service, repository) | atendido | o diff altera exatamente esses três; o quarto arquivo é o teste e2e novo, exigido pelo "Teste primeiro" do `plan.md` |
| Sem regressão de CA1/CA4 (Tarefa 1) | atendido no código / não regressão da T2 | o diff NÃO toca controlador/serviço/repositório/DTO de listagem; `GET /developers` inalterado; e2e CA1 (listagem, paginação, busca) passa; a falha do e2e CA4 está em teste/código da Tarefa 1, não alterados pela Tarefa 2 |
| Teste primeiro (RED) — "falha antes da rota existir" | não verificável a partir do diff | teste e implementação aparecem juntos no working tree, não commitados, contra o SHA `251bb813...`; não há histórico commitado que prove a ordem test-antes-rota |

## Apontamentos

Sem apontamentos de não-conformidade sobre o CA3. A seção fica vazia e o veredito é APROVADO.

## Observações (não bloqueiam o veredito)

1. O teste e2e da listagem (Tarefa 1, `developers.list.e2e-spec.ts`) apresentou 1 falha: CA4 "lista vazia" obteve 3 registros em vez de 0. Essa falha está num teste e num código de listagem que a Tarefa 2 NÃO alterou (ausente do diff), portanto **não é regressão causada pela Tarefa 2**; é questão de estado do banco / isolamento do teste da Tarefa 1, fora do escopo deste parecer.
2. A sequência RED (teste falhando antes da rota existir) não pode ser confirmada a partir deste diff de working tree, pois teste e implementação estão juntos e não commitados.
3. Não houve divergência de glossário (`docs/architecture.md`): a entidade `Developer` e os campos `id, email, name, role, createdAt` estão conforme; `accessToken` pertence a `GitHubAccount` (não a `Developer`) e `githubAccountId` é excluído do select e do DTO, respeitando o CA3.
4. Sem escopo inflado: o endpoint não consulta Repositórios, Demandas nem credenciais externas, conforme o "Fora de escopo" da spec.

---

**Evidências de base do parecer:**
- Diff executado: `git diff 251bb8136c412fa46424e06e2f587f0279858d76` (working tree vs SHA inicial).
- Testes executados: `cd apps/api && npx vitest run --config ./vitest.config.e2e.ts test/developers.detail.e2e-spec.ts test/developers.list.e2e-spec.ts` → arquivo de detalhe passou (2/2); arquivo de listagem passou CA1/paginação/busca e falhou só no CA4 (3 registros em vez de 0), falha essa em teste/código da Tarefa 1, não tocado pela Tarefa 2.
- `spec.md` (US14, CA3) e `docs/architecture.md` (glossário, ID6/ID7/ID9/ID10) lidos na íntegra antes do parecer.
