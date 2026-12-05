# Parecer de Conformidade — Tarefa 6 (rodada 2 — r2)

**Veredito:** APROVADO

## Contexto

- Branch: `9-solicitar-regeneracao-de-tarefa` (Issue #9 — US09)
- SHA base: `a9825ca02b5dfbd9d3a2f5241f2047ffc8150e36`
- `git diff` + `git status --short`: apenas `apps/web/src/features/auth/apiService.ts` modificado (adicionou `regenerarTarefa`) e arquivos novos em `apps/web/src/features/executions/` (`RegenerarTarefa.tsx`, `RegenerarTarefa.test.tsx`) mais o arquivo de decisões da rodada 1. **Nenhum arquivo em `apps/api/` foi alterado** — conforme permitido ("exceto apiService.ts que é do frontend").
- Testes executados: `cd apps/web && npx vitest run src/features/executions/RegenerarTarefa.test.tsx` → **4 passed (4)**.

## Critérios verificados

| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA1 — POST /tarefas/:id/regenerar, sucesso 201 + nova tentativa exibida | atendido | `RegenerarTarefa.tsx:237`; `apiService.ts` (`regenerarTarefa`); teste: `RegenerarTarefa.test.tsx:74-101` (verifica URL, método POST, header `Bearer token-teste` e `msg-sucesso`) |
| CA2 — histórico de tentativas mantido | fora desta tarefa (backend, Tarefa 5) | critério de persistência do backend (Tarefa 5); o frontend exibe os dados da nova tentativa criada na mensagem de sucesso |
| CA3 — 400 quando não há resultado rejeitado + motivo | atendido | `RegenerarTarefa.tsx:253` (trata `não há resultado rejeitado`); teste: `RegenerarTarefa.test.tsx:103-119` (`role="alert"` + texto) |
| CA4 — 400 saldo insuficiente + mensagem de saldo | atendido | `RegenerarTarefa.tsx:251-252`; teste: `RegenerarTarefa.test.tsx:121-137` |
| CA5 — 403 pertence a outro desenvolvedor + permissão | atendido | `RegenerarTarefa.tsx:247-248`; teste: `RegenerarTarefa.test.tsx:139-155` |
| Teste de componente/integração do frontend presente | atendido | `apps/web/src/features/executions/RegenerarTarefa.test.tsx` (4 testes, todos passando) |
| Sem alteração indevida no backend | atendido | diff afeta apenas frontend (`apiService.ts` + 2 arquivos novos em `apps/web/src/features/executions/`) |
| Acessibilidade (roles, labels, contraste, teclado, leitor de tela) | atendido | `role="heading"` (h1:283), `role="button"` (301), `role="alert"` no erro (329), ícones decorativos com `aria-hidden="true"` (345+), `<button>` real focável (corrigido do link falso da rodada 1), tokens de contraste adequados |

## Apontamentos

Nenhum. As duas decisões pendentes da rodada 1 (`tarefa-06-decisoes-r1.md`) foram corrigidas nesta implementação:
1. Retorno de `regenerarTarefa` agora tipado (`Promise<{id, taskId, status, startedAt, creditConsumed}>`), não mais `Promise<unknown>` — não quebra `tsc --noEmit`.
2. Elemento "Voltar ao Workspace" agora é `<button type="button">` real (focável por Tab, anuncia botão), não mais `<a role="link" onClick>` sem `href`.

## Justificativa

A implementação da Tarefa 6 cobre integralmente CA1-CA5 na camada frontend: chama `POST /tarefas/:id/regenerar`, trata 201 (sucesso com exibição da nova tentativa), 400 (sem resultado rejeitado e saldo insuficiente, com mensagens distintas) e 403 (sem permissão). O teste de componente/integração está presente, cobre todos os cenários e passa (4/4). Não há alteração indevida no backend. A acessibilidade (roles, labels claros, contraste via design tokens, navegação por teclado com botões reais, `role="alert"` para leitor de tela) está presente. Não há escopo inflado: CA2 pertence ao backend (Tarefa 5) e não foi forçado no frontend.

Não há edições de código a fazer. O parecer fica por aqui.
