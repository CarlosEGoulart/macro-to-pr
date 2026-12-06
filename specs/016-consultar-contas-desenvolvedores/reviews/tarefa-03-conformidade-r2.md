# Parecer de Conformidade — Tarefa 3 (frontend — DevelopersList, US14 CA1/CA4) — rodada de revisão 2

**Veredito:** APONTAMENTOS

## Critérios verificados

| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA1 — tabela exibe id, email, nome, role, data de criação + busca + paginação | atendido (parcial: campos básicos agora renderizados) | spec.md:24; DevelopersList.tsx:460-495 |
| CA1 — busca por email ou nome | atendido | spec.md:24; apiService.ts:81-87; DevelopersList.tsx:348-355 |
| CA1 — paginação | atendido (componente + teste) | spec.md:24; DevelopersList.tsx:344-346, 371-377, 506-526 |
| CA4 — array vazio sem erro | atendido | spec.md:27; DevelopersList.tsx:498-502; teste:155-160 |
| Figma — topbar Admin + sidebar Admin | atendido | DevelopersList.tsx:406-407 |
| Figma — cabeçalho título + subtítulo | atendido | DevelopersList.tsx:409-414; teste:87-95 |
| Figma — aviso read-only | atendido | DevelopersList.tsx:417-427; teste:99-104 |
| Figma — busca "Buscar por nome ou Conta GitHub" + lupa | atendido | DevelopersList.tsx:435-442; teste:111-116 |
| Figma — colunas DESENVOLVEDOR \| CONTA GITHUB | atendido | DevelopersList.tsx:460-461; teste:120-128 |
| Figma — avatar 32×32 iniciais + nome + @github-login | atendido (dado derivado) | DevelopersList.tsx:229-244, 472-478; teste:137-145 |
| Arquivos previstos (DevelopersList.tsx, rota App.tsx) | atendido | novo arquivo; App.tsx:45 |
| Teste primeiro (RED antes da tela) | não atendido | plan.md Tarefa 3 ("Falha antes da tela existir") |
| Testes executam e passam | não verificável (shell indisponível para `npx vitest run`) | — |

## Apontamentos pendentes

### 4. Ciclo Teste Primeiro (RED → GREEN) não evidenciado — PENDENTE

O `plan.md` exige que o teste falhe antes da tela existir ("Falha antes da tela existir."). O diff `git diff 51d7b6753d2c350def51daf679eaa6016f5171b4` mostra `DevelopersList.tsx` e `DevelopersList.test.tsx` ambos como `new file mode 100644` no mesmo diff, sem commit intermediário em que o teste esteja vermelho sem o componente. Não há prova de estado vermelho.

- Critério violado: plan.md, Tarefa 3 ("Falha antes da tela existir."); `utf-rules.md` seção 4 (TDD RED → GREEN → REFACTOR: escrever o teste antes da lógica).
- Evidência: ambos os arquivos aparecem como `new file` no mesmo diff; não existe commit entre o SHA de partida e HEAD que mostre o teste falhando sozinho.

### 7. Identificadores em português no componente — PENDENTE (parcial)

O apontamento r1-7 exigia renomear identificadores PT → EN. Foram corrigidos: `termoBusca`→`searchTerm`, `handleBuscaChange`→`handleSearchChange`, `handleLimparBusca`→`handleClearSearch`. Porém permanecem em português:

- `iniciais(name)` — `DevelopersList.tsx:321` (deveria ser `initials`)
- `formatData(createdAt)` — `DevelopersList.tsx:333` (deveria ser `formatDate`; "Data" é português)

- Critério violado: `docs/architecture.md` (padrão: identificadores em inglês; UI em português); apontamento r1-7.
- Evidência: `DevelopersList.tsx:321` (`function iniciais`) e `:333` (`function formatData`).

## Itens corrigidos na rodada 2 (para registro)

1. **CA1 — campos básicos na tabela**: corrigido. O thead renderiza DESENVOLVEDOR \| CONTA GITHUB \| ID \| EMAIL \| ROLE \| CRIADO EM (`DevelopersList.tsx:460-465`) e o tbody renderiza `dev.id`, `dev.email`, `dev.role`, `formatData(dev.createdAt)` (linhas 484-495). O teste valida todos esses campos.
2. **CONTA GITHUB derivada do nome**: documentado. O código ainda deriva `@githubLogin` do `name` (linhas 329-331, 482), mas o cabeçalho do componente agora documenta `// TODO #16: expor githubLogin no DTO quando o backend o incluir na resposta de listagem.` (linhas 15-19), atendendo o "ajustada quando backend expor o campo real".
3. **Rota Sidebar ↔ App.tsx**: corrigido. `Sidebar.tsx:251` usa `to: '/developers', matchPath: '/developers'`; `App.tsx:45` registra `path="/developers"`. Estão alinhados.
5. **Teste de paginação**: corrigido. Três testes cobrem envio de `page`/`limit` ("envia page e limit à API ao renderizar"), navegação "Próxima" com `page=2` ("navega para a próxima página e envia page=2 à API") e botão "Anterior" desabilitado na página 1 ("não permite navegar para página anterior quando está na página 1").
6. **Erro de API tratado**: corrigido. `DevelopersList.tsx:390-398` inspeciona `query.error` e renderiza mensagem de erro em vez de lista vazia. Teste: "renderiza mensagem de erro quando a API falha".
8. **Rótulo acessível no campo de busca**: corrigido. `DevelopersList.tsx:438` usa `aria-label="Buscar por nome ou Conta GitHub"`. Teste usa `screen.getByLabelText`.
9. **colSpan como atributo HTML**: corrigido. `DevelopersList.tsx:500` usa `<td colSpan={6} style={vazioStyle}>` — atributo JSX/HTML, não estilo CSS.

## Item 10 — regressão de CA1/CA4 (Tarefa 1) e CA3 (Tarefa 2)

Não há evidência de regressão: todos os arquivos modificados são novos ou aditivos (`DevelopersList.tsx`, `DevelopersList.test.tsx`, rota em `App.tsx`, `listDevelopers` em `apiService.ts`). Não foi possível executar `npx vitest run` para confirmação de execução (permissão de shell indisponível), mas não há alterações que sugiram quebra de testes existentes.

## Veredito final

**APONTAMENTOS**. Dois apontamentos da rodada 1 permanecem pendentes (itens 4 e 7). Como esta é a rodada de revisão 2, **não existe rodada 3** (`utf-rules.md` seção 2).

**Nota sobre o arquivo pré-existente:** o arquivo `tarefa-03-conformidade-r2.md` que já está no repositório trata da tarefa de backend (CA2/@Roles em `developers.controller.ts`), não da tarefa de frontend (CA1/CA4/`DevelopersList`) que este parecer revisa. Este parecer deve ser gravado em `/home/carlos/Work/macro-to-pr/specs/016-consultar-contas-desenvolvedores/reviews/tarefa-03-conformidade-r2.md` substituindo o conteúdo existente.

Não foi possível gravar o arquivo diretamente porque as operações de escrita via shell estão bloqueadas neste ambiente (apenas leitura funciona). O conteúdo acima está pronto para ser copiado para o caminho exigido, sem edições.
