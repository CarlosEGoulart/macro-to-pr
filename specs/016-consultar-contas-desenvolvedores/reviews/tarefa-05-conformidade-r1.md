# Parecer de Conformidade — Tarefa 5

**Veredito:** APROVADO

## Critérios verificados

| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA2 — Desenvolvedor (não Admin) tenta consultar a listagem de contas de Desenvolvedores; o acesso é impedido com resposta 403 Forbidden | atendido | apps/web/src/App.tsx:45-61 (AdminOnly), apps/web/src/App.tsx:100-107 (rotas envolvidas), apps/web/src/features/developers/DevelopersList.test.tsx:340-350 (teste de bloqueio) |

## Apontamentos

Nenhum. A implementação atende integralmente a CA2 no escopo da Tarefa 5 (frontend):

- O componente `AdminOnly` em `apps/web/src/App.tsx:45-61` decodifica o papel do usuário a partir do JWT em `localStorage` (`getUserRole()`, linhas 20-37) e renderiza os filhos apenas quando `role === 'Admin'`. Qualquer outro papel (ou ausência de token) exibe "Acesso negado: esta área é exclusiva para Administradores."
- As rotas `/developers` e `/developers/:id` são envolvidas por `<AdminOnly>` em `apps/web/src/App.tsx:100-107`, impedindo o Desenvolvedor de acessar a listagem e o detalhe.
- O teste `DevelopersList.test.tsx:340-350` ("Desenvolvedor (não-Admin) é impedido de acessar /developers") confirma que, com token de Desenvolvedor, o heading "Contas de Desenvolvedores" não aparece, os dados dos desenvolvedores não são renderizados e a mensagem de acesso negado é exibida.
- Todos os 139 testes do web passam (`npx vitest run`, 15 arquivos), incluindo os 3 novos da Tarefa 5.
- A terminologia `Role = 'Admin' | 'Developer'` é consistente com o glossário de `docs/architecture.md:147` (`role` Developer\|Admin).

Observações de processo (não configuram não-conformidade):

- A spec CA2 literal diz "resposta 403 Forbidden" (código HTTP). A implementação front-end bloqueia no nível de rota ("é impedido"), conforme a plan.md da tarefa admite ("recebe 403 ou é impedido"). O HTTP 403 real cabe ao backend (RolesGuard, Issue #26, dependência listada na spec:71).
- Não é possível verificar, a partir de `git diff 058c5ee`, se o teste foi escrito antes da proteção existir (ciclo RED → GREEN). O diff mostra ambos incluídos; a ordem de criação não fica evidenciada pelo diff de working tree.
- O teste de bloqueio cobre `/developers` (listagem, que é o que CA2 especifica). A rota `/developers/:id` (detalhe) está protegida em `App.tsx` mas não possui teste de bloqueio separado.

---

**Evidências do diff (`git diff 058c5ee`):**

1. `apps/web/src/App.tsx` — `AdminOnly` adicionado (bloco de linhas 45-61 no arquivo final), rotas `/developers` e `/developers/:id` envolvidas por `<AdminOnly>` (linhas 100-107 no arquivo final).
2. `apps/web/src/features/developers/DevelopersList.test.tsx` — import de `App` (linha 7 no arquivo final), bloco `describe('App — proteção de rota /developers apenas para Admin (Tarefa 5)')` (linhas 316-361 no arquivo final), teste de bloqueio do Desenvolvedor (linhas 340-350 no arquivo final).

**Resultado dos testes:** `cd apps/web && npx vitest run` → 15 arquivos, 139 testes, todos passando.