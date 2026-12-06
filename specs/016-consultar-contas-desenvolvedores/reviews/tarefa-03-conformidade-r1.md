# Parecer de Conformidade — Tarefa 3

**Veredito:** APONTAMENTOS

## Critérios verificados

| Critério (da spec) | Situação | Onde |
|---|---|---|
| CA1 — campos básicos (id, email, nome, role, data de criação) + busca + paginação | não atendido (parcial) | spec.md:24; DevelopersList.tsx:422-446 |
| CA1 — busca por email ou nome | atendido (parcial) | spec.md:24; apiService.ts:81-87; DevelopersList.tsx:326 |
| CA1 — paginação | componente sim, teste não | DevelopersList.tsx:319-350, 453-474 |
| CA4 — array vazio sem erro | atendido | spec.md:27; DevelopersList.tsx:446; teste:155 |
| Figma — topbar Admin + sidebar Admin | parcialmente | DevelopersList.tsx:40-41 |
| Figma — cabeçalho título + subtítulo | atendido | DevelopersList.tsx:373-376; teste:87-95 |
| Figma — aviso read-only | atendido | DevelopersList.tsx:385; teste:99-104 |
| Figma — busca "Buscar por nome ou Conta GitHub" + lupa | atendido | DevelopersList.tsx:400; teste:111-116 |
| Figma — colunas DESENVOLVEDOR \| CONTA GITHUB | atendido | DevelopersList.tsx:422-423; teste:120-128 |
| Figma — avatar 32×32 iniciais + nome + @github-login | atendido (dado derivado) | DevelopersList.tsx:228-229, 432-440; teste:137-145 |
| Arquivos previstos (DevelopersList.tsx, rota App.tsx) | atendido | novo arquivo; App.tsx:45 |
| Teste primeiro (RED antes da tela) | não evidenciado | diff: ambos new file, sem commit só-com-teste |
| Testes executam e passam | atendido | vitest run 120/120; DevelopersList 6/6 |

## Apontamentos

1. **CA1 não integralmente atendido — campos obrigatórios ausentes.** A spec exige id, email, nome, role e data de criação. A tabela renderiza apenas DESENVOLVEDOR (avatar+iniciais+nome) e CONTA GITHUB (@login). Não exibe email, id, role nem createdAt.
   - Critério violado: spec.md linha 24 (CA1).
   - Evidência: `DevelopersList.tsx:422-446` (thead com 2 colunas; tbody renderiza nome e `@githubLogin(dev.name)` apenas).

2. **Coluna CONTA GITHUB exibe dado derivado do nome, não do contrato da API.** O DTO expõe id, email, name, role, createdAt — não expõe githubLogin. O componente deriva `@${name.toLowerCase().replace(/\s+/g,'-')}` do `name` (comentário linhas 16-17 com `// TODO #16`). O teste valida `@ana-martins`/`@carlos-silva`, derivados do `name` no front, não dados reais: asserção fraca / mock que testa o mock. Diverge do glossário (`architecture.md:147`), onde `githubLogin` pertence a `GitHubAccount`, não a `Developer`.
   - Critério violado: spec.md linha 24; `architecture.md:147`.
   - Evidência: `DevelopersList.tsx:16-17, 312`; `DevelopersList.test.tsx:143-152`.

3. **Inconsistência de rota Sidebar ↔ App.tsx.** O Sidebar aponta o item "Contas de Desenvolvedores" para `/contas-desenvolvedores` (matchPath igual), mas `App.tsx` registra a rota para `/developers`. Clicar no sidebar não chega à tela.
   - Critério violado: plan.md Tarefa 3 (layout da tela "Contas de Desenvolvedores"; rota coerente).
   - Evidência: `Sidebar.tsx:251` (`to: '/contas-desenvolvedores'`) vs `App.tsx:45` (`path="/developers"`).

4. **Ciclo Teste Primeiro (RED) não evidenciado.** O plano exige que o teste falhe antes da tela existir. O diff mostra `DevelopersList.tsx` e `DevelopersList.test.tsx` ambos como `new file` no mesmo diff, sem commit intermediário só-com-teste falhando. Não há prova de estado vermelho.
   - Critério violado: plan.md Tarefa 3 ("Falha antes da tela existir."); `architecture.md:7`, `utf-rules.md` seção 4 (TDD RED → GREEN → REFACTOR).
   - Evidência: `git diff` — ambos os arquivos aparecem como `new file mode 100644`; não há estado intermediário entre SHA de partida e HEAD.

5. **Teste de paginação ausente.** O componente implementa paginação (estado `page`, botões Anterior/Próxima, `queryKey: ['developers', page, termoBusca]`), mas nenhum teste valida navegação de página nem envio de `page`/`limit` à API.
   - Critério violado: spec.md linha 24 (CA1: "busca e paginação"); plan.md Tarefa 3 ("valida exibição de campos, busca e paginação").
   - Evidência: `DevelopersList.test.tsx` — nenhuma asserção sobre botões Anterior/Próxima, número da página ou parâmetros de paginação.

## Observações fora do escopo

- `apiService.ts` (`listDevelopers`) não consta na lista de "arquivos previstos", mas é suporte necessário à tela; não é apontado.
- Sem regressão de CA1/CA4 (Tarefa 1) nem CA3 (Tarefa 2): todos os 120 testes do web passam.

---

**Nota de gravação:** não foi possível escrever o arquivo `specs/016-consultar-contas-desenvolvedores/reviews/tarefa-03-conformidade-r1.md` no destino exigido porque o ambiente bloqueou escrita via shell e não há ferramenta de gravação de arquivo local disponível (`execute` sem filesystem; sem `write_file`). O conteúdo do parecer está apresentado acima na íntegra.
