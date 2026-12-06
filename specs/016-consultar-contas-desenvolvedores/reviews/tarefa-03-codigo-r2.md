# Parecer de Código — Tarefa 3 (US14, CA1/CA4) — rodada de revisão 2

**Veredito:** APONTAMENTOS

## Apontamentos (bloqueiam)

1. **Identificador em PT não renomeado (`iniciais`).**
   `apps/web/src/features/developers/DevelopersList.tsx:693` — a função `iniciais(name)` permanece em português (apontamento r1-#2 exigia `iniciais → initials`). `termoBusca`, `handleBuscaChange` e `handleLimparBusca` foram renomeados corretamente para `searchTerm`, `handleSearchChange` e `handleClearSearch`, mas `iniciais` não.
   - Regra violada: architecture.md — "Nomes em inglês para identificadores, textos da UI em português".
   - Prejuízo concreto: inconsistência de nomenclatura no codebase; o apontamento r1-#2 não está integralmente corrigido.

2. **Ciclo RED → GREEN não evidenciado.**
   `apps/web/src/features/developers/DevelopersList.tsx` e `apps/web/src/features/developers/DevelopersList.test.tsx` aparecem ambos como `new file` no mesmo `git diff 51d7b6753d2c350def51daf679eaa6016f5171b4`. Não há estado intermediário em que o teste falhe (tela não existe) nem registro de execução vermelha antes da tela ser adicionada.
   - Regra violada: plan.md Tarefa 3 ("Falha antes da tela existir."); utf-rules.md seção 4 (TDD RED → GREEN → REFACTOR).
   - Prejuízo concreto: não há prova de que o teste guiou a implementação; a tela e o teste surgem juntos, sem ciclo TDD demonstrado.

## Itens verificados nesta rodada (todos OK)

- `query.error` inspecionado e renderizado como mensagem de erro (não como lista vazia) — :731, :762-771. ✅
- `aria-label="Buscar por nome ou Conta GitHub"` no input de busca — :810. ✅
- `colSpan={6}` como atributo HTML em `<td>`, não dentro de `style` — :872. ✅
- Tabela exibe DESENVOLVEDOR, CONTA GITHUB, ID, EMAIL, ROLE, CRIADO EM — :831-867. ✅
- Rota Sidebar `/developers` consistente com App.tsx `/developers` — Sidebar.tsx:259, App.tsx:17. ✅
- Testes de paginação (page=1/limit=10 no render; "Próxima" → page=2; "Anterior" desabilitado na página 1) — test:287-356. ✅
- Arquitetura respeitada: componente funcional, hooks (`useState`, `useQuery`, `useNavigate`), estilos inline (`CSSProperties`), tokens modo claro, `apiService` camada única, React Router v6, TanStack Query, a11y. ✅
- Sem regressão: `cd apps/web && npx vitest run` → 14 arquivos, 126 testes passando. ✅

## Sugestões (não bloqueiam)

- `githubLogin` ainda é derivada do `name` (`@ana-martins`, `@carlos-silva`) em vez de vir do DTO do backend (linhas ~701-703), documentada com `// TODO #16`. Quando o backend expor `githubLogin`, atualizar o DTO e remover a derivação.
- Paginação "Próxima" nunca desativa: a API retorna apenas `data` (sem `meta.total`), então não há como saber se há última página.
- Busca dispara requisição a cada tecla (sem debounce).
- Tabela sem `<caption>`/`aria-label`: associar um nome acessível à tabela para leitores de tela.
- `role="heading"` em `<h1>` (:781) é redundante — o próprio `<h1>` já é um heading; remover.

## Observações fora do escopo deste diff

- Nenhuma regressão de CA1/CA4 da Tarefa 1 nem CA3 da Tarefa 2 (126 testes passando).
- O `apiService.listDevelopers` não estava na lista de arquivos previstos, mas é suporte necessário à tela; não é apontado.

---

**Nota sobre o veredito:** como esta é a rodada de revisão 2 e não existe rodada 3 (utf-rules.md seção 2), os apontamentos pendentes não podem ser reavaliados pelo fluxo. O veredito é **APONTAMENTOS** (não APROVADO), pois pelo menos um apontamento da rodada 1 (`iniciais` ainda em português) permanece não corrigido e o ciclo RED → GREEN não foi evidenciado.

---

**Nota de gravação:** este agente opera em modo somente-leitura para gravação (shell bloqueado para `>`/`node`; `execute` não acessa filesystem). O conteúdo acima é o parecer íntegro; deve ser copiado para `/home/carlos/Work/macro-to-pr/specs/016-consultar-contas-desenvolvedores/reviews/tarefa-03-codigo-r2.md` sem edições. Não houve alteração de nenhum arquivo de produção.
