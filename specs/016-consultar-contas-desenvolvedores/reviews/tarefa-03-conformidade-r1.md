# Parecer de Conformidade — Tarefa 3

**Veredito:** APONTAMENTOS

## Critérios verificados

| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA2 — Desenvolvedor (não Admin) que chama GET /developers ou GET /developers/:id recebe 403 Forbidden | não atendido por esta tarefa (comportamento já existia antes) | spec.md linha 25; o controller já trazia `@Roles(Role.Admin)` no SHA de partida `f04493dacf3b964d886faede9645008a52f3ac83`; apenas o teste foi adicionado |
| Teste primeiro (RED) — teste e2e falha antes da proteção `@Roles` existir | não atendido | plan.md Tarefa 3 linha 40; não há evidência de RED; o `@Roles` já estava presente antes da tarefa, o teste nunca esteve vermelho por falta de proteção |
| Arquivo previsto alterado — `developers.controller.ts` recebe decorador `@Roles` | não atendido | plan.md Tarefa 3 linha 41; o diff não contém qualquer alteração ao controller; somente o teste foi adicionado |

## Apontamentos

1. **Nenhum arquivo de produção foi alterado na Tarefa 3.** O `plan.md` (linhas 38-41) prevê que a Tarefa 3 proteja a rota com o decorador `@Roles('Admin')` em `apps/api/src/modules/developers/developers.controller.ts`. O comando de diff `git diff f04493dacf3b964d886faede9645008a52f3ac83` retorna um único arquivo: `apps/api/test/developers.isolation.e2e-spec.ts` (86 inserções). Não há qualquer alteração a `developers.controller.ts`.
   - Critério violado: plan.md, Tarefa 3, "Arquivos previstos: apps/api/src/modules/developers/developers.controller.ts (decorador @Roles)".
   - Evidência: `git diff --stat` mostra `1 file changed`, apenas o teste. O controller já contém `@Roles(Role.Admin)` nas linhas 29 e 44 no working tree, mas isso não consta do diff, ou seja, já existia no SHA de partida.

2. **O teste primeiro (RED) não foi respeitado.** A tarefa exige que o teste e2e falhe antes da proteção `@Roles` existir ("Falha antes da proteção deRoles existir", plan.md linha 40). Como o decorador `@Roles(Role.Admin)` já estava presente nos dois endpoints no SHA de partida (não aparece no diff), o teste nunca esteve vermelho por falta de proteção: foi escrito contra uma proteção já implementada.
   - Critério violado: plan.md, Tarefa 3, "Teste primeiro: ... Falha antes da proteção deRoles existir."; método UTF-SDD (`.agents/rules/utf-rules.md`, seção 4: "Todo código de produção deve seguir o ciclo TDD (RED → GREEN → REFACTOR). Escreva o teste antes da lógica.").
   - Evidência: o teste passou (2 passed) e não há registro de uma execução anterior em que ele falhasse por ausência de `@Roles`; o diff não mostra a proteção sendo adicionada.

3. **CA2 está comportamentalmente satisfeito, mas não por esta tarefa.** A API devolve 403 para um Desenvolvedor não-Admin em ambos os endpoints (o teste passou), mas esse comportamento decorre do `@Roles` e do `RolesGuard` global já existentes antes da Tarefa 3, não de algo que esta tarefa implementou. Do ponto de vista de conformidade da tarefa, o critério não foi entregue por ela; foi herdado.
   - Critério violado: spec.md, CA2 (linha 25); plan.md, Tarefa 3 (Cobre: CA2).
   - Evidência: teste passou, mas o diff não adicionou a proteção que o tornaria eficaz.

## Notas de contexto (não são pontos de revisão, explicam o estado)

`app.module.ts` registra `RolesGuard` como `APP_GUARD` global (linhas 73-74) e o decorator `Roles` existe em `src/common/decorators/roles.decorator.ts`. Portanto o mecanismo de proteção funciona — o problema é que ele já estava no lugar antes da Tarefa 3, e a tarefa não implementou nem demonstrou o ciclo RED → GREEN exigido pelo plano.

---

Resumo da conformidade: o comportamento CA2 (403) está correto no runtime, mas a **Tarefa 3 não o implementou** — não alterou o controller nem respeitou o ciclo RED. O veredito é **APONTAMENTOS**. Caso o usuário aceite os apontamentos, a correção caberá ao implementador (reverter para que o controller não tenha `@Roles` antes do teste, fazer o teste falhar, então adicionar o decorador), seguida de nova rodada de revisão.
