# Parecer de Código — Tarefa 3

**Veredito:** APONTAMENTOS

## Apontamentos (bloqueiam)

1. **Erro de API engolido silenciosamente — falha renderizada como lista vazia.**
   `apps/web/src/features/developers/DevelopersList.tsx:332-333` — `useQuery` monta `developers = query.data ?? []` e `isLoading = query.isLoading`, mas nunca inspeciona `query.error`. Quando `listDevelopers` rejeita (403 Forbidden, 500, falha de rede), `isLoading` fica falso, `query.data` é `undefined`, `developers` vira `[]` e a tela renderiza "Nenhum desenvolvedor encontrado." como se fosse lista vazia (CA4). O Admin não consegue distinguir uma lista vazia válida de uma falha de rede ou de API.
   - Regra violada: architecture.md, seção "O que reprova" — "tratamento de erro que engole a falha silenciosamente".
   - Prejuízo concreto: CA4 (lista vazia sem erro) pode ser falso-positivo; erros 403/500/rede mascarados como lista vazia, sem mensagem ao usuário.

2. **Identificadores em português no componente.**
   `apps/web/src/features/developers/DevelopersList.tsx:304` (`iniciais`), `:319` (`termoBusca`), `:335` (`handleBuscaChange`), `:340` (`handleLimparBusca`). Todo o restante do codebase (apiService, Header, Sidebar, rotas) usa inglês para identificadores.
   - Regra violada: architecture.md — "Nomes em inglês para identificadores, textos da UI em português (projeto PT-BR)".
   - Prejuízo concreto: inconsistência de nomenclatura no codebase; dificulta manutenção por time internacional e colide com o padrão declarado da arquitetura.

3. **Campo de busca sem rótulo acessível para leitor de tela.**
   `apps/web/src/features/developers/DevelopersList.tsx:401-402` — `<input placeholder="Buscar por nome ou Conta GitHub">` não tem `aria-label`, `aria-labelledby` nem `<label>` associado. O botão "Limpar busca" (:410) tem `aria-label`, mas o input principal não. Placeholder não é rótulo para tecnologias assistivas.
   - Regra violada: architecture.md — "Acessibilidade (contraste, teclado, leitor de tela, labels claros)".
   - Prejuízo concreto: usuário de leitor de tela não identifica o propósito do campo de busca.

4. **`colSpan` informado como estilo CSS (ignorado) na linha de estado vazio.**
   `apps/web/src/features/developers/DevelopersList.tsx:446` — `<td style={{ ...vazioStyle, colSpan: 2 }}>`. `colSpan` é atributo HTML, não propriedade CSS; é ignorado no objeto `style`. A célula "Nenhum desenvolvedor encontrado." não ocupa as 2 colunas da tabela.
   - Regra violada: architecture.md — qualidade de renderização front-end (HTML semântico correto).
   - Prejuízo concreto: layout da linha vazia não abrange a largura da tabela; texto centralizado apenas na primeira coluna.

## Sugestões (não bloqueiam)

- `githubLogin` é derivada do nome (`@ana-martins`, `@carlos-silva`) em vez de vir do DTO do backend (linhas ~309-314), documentada com `// TODO #16`. O teste valida dados derivados, não reais da API. Quando o backend expor `githubLogin`, atualizar o DTO e remover a derivação.
- Paginação "Próxima" nunca desativa: a API retorna apenas `data` (sem `meta.total`), então não há como saber se há próxima página. Avaliar inclusão de `meta` na resposta para desativar o botão na última página.
- Busca dispara requisição a cada tecla (sem debounce). Considerar estabilização do termo para evitar excesso de requisições.
- Tabela sem `<caption>`/`aria-label`: associar um nome acessível à tabela para leitores de tela.
- `role="heading"` em `<h1>` (:372) é redundante — o próprio `<h1>` já é um heading; remover.

## Observações fora do escopo deste diff

- Os arquivos `specs/016-consultar-contas-desenvolvedores/reviews/tarefa-03-codigo-r2.md` e `tarefa-03-conformidade-r2.md` aparecem no working tree, mas dizem respeito à Tarefa 3 de backend (CA2, rodada 2), não à Tarefa 3 front-end (US14, CA1/CA4) que estou revisando. Não os avaliei neste parecer.
- Tensão entre CA1 (exibir id, email, role, data de criação) e o layout do Figma (colunas DESENVOLVEDOR | CONTA GITHUB com nome + @github-login): o código segue o Figma conforme prescrito pela tarefa; o enquadramento com CA1 cabe ao revisor de conformidade.

---

Itens verificados nesta rodada (todos OK):
- Componente React funcional com hooks (`useState`, `useQuery`, `useNavigate`) — :317.
- Estilos inline (`style`) com `CSSProperties` para jsdom — em todo o componente.
- Design tokens do modo claro (`#6164F1`, `#FFFFFF`, `#F9FAFB`, `#111827`, `#6B7280`) — bloco `tokens` no topo do componente.
- `apiService` como camada única de API; `listDevelopers` injeta `Authorization: Bearer <token>` do localStorage via `request()` — apiService.ts :87-124.
- React Router v6: rota `/developers` em App.tsx :45.
- TanStack Query para dados: `useQuery` com `queryKey: ['developers', page, termoBusca]` — :323.
- Textos da UI em português; identificadores majoritariamente em inglês.
- Toque apenas nos arquivos desta tarefa (App.tsx, apiService.ts, DevelopersList.test.tsx, DevelopersList.tsx).
- Sem regressão: `npx vitest run` → 14 arquivos, 120 testes passando (as mensagens "Not implemented: navigation to another Document" são avisos esperados do jsdom sobre `window.location.href`).
- Régua aplicada: `docs/architecture.md` (stack, camadas, tokens, apiService, React Router v6, TanStack Query, acessibilidade, nomes em inglês / UI em português).

**Nota de processo:** este agente opera em modo somente-leitura e não possui permissão de gravação no filesystem (shell bloqueado para `>`/`node`). O conteúdo acima é o parecer íntegro; deve ser copiado para o caminho `specs/016-consultar-contas-desenvolvedores/reviews/tarefa-03-codigo-r1.md` sem edições, conforme exige a utf-rules.md seção 7.

**Veredito final:** APONTAMENTOS (4 bloqueios). Nenhum deles impede o funcionamento nos testes, mas todos comprometem sustentabilidade, acessibilidade e correção de tratamento de erro.
