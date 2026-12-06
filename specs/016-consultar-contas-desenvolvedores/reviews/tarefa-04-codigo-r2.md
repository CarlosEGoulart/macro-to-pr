# Parecer de Código — Tarefa 4 (Rodada 2)

**Veredito:** APROVADO

## Contexto

Revisão somente leitura do diff `git diff 599213f320953566fa198af37234c50c978c1458` contra `docs/architecture.md` e `specs/016-consultar-contas-desenvolvedores/spec.md` (CA3). Esta é a rodada de revisão 2, após os 3 apontamentos da rodada 1 terem sido aceitos (vide `tarefa-04-decisoes-r1.md`).

Arquivos tocados pela tarefa:

- `apps/web/src/App.tsx` — rota `/developers/:id`
- `apps/web/src/features/auth/apiService.ts` — `DeveloperDto` + `getDeveloperById`
- `apps/web/src/features/developers/DeveloperDetail.tsx` — novo componente
- `apps/web/src/features/developers/DeveloperDetail.test.tsx` — novo teste
- `apps/web/src/features/developers/developer.tokens.ts` — novo módulo de tokens compartilhado

Limitação: não foi possível executar `npx vitest run src/features/developers/DeveloperDetail.test.tsx` neste ambiente (shell com permissão negada — mesma limitação da rodada 1). O parecer é baseado em leitura estática do diff e dos padrões declarados em `docs/architecture.md`.

## Verificação dos apontamentos da rodada 1

Todos os 3 apontamentos foram corrigidos.

### 1. Tokens de design extraídos para módulo compartilhado — CORRIGIDO ✓

Foi criado `apps/web/src/features/developers/developer.tokens.ts`, exportando `developerTokens` (cores, espaçamento, tipografia do modo claro, espelhando `docs/design-tokens.md`: primaria `#6164F1`, superficieCard `#FFFFFF`, superficieSidebar `#F9FAFB`, texto `#111827`, textoSuave `#6B7280`, xs..2xl, font).

`DeveloperDetail.tsx` importa `developerTokens` de `./developer.tokens` e usa `tokens.X` em todos os `style`. Não há mais cores/espaçamento/tipografia hardcoded no componente. A duplicação apontada em `DeveloperDetail.tsx:31-51` foi eliminada.

(O comentário do módulo cita reuso por DevelopersList/Header/Sidebar; atualmente somente DeveloperDetail importa. O alinhamento dos demais componentes é matéria de manutenção fora do escopo desta tarefa, já sinalizada na rodada 1.)

### 2. Tipo compartilhado com apiService.getDeveloperById — CORRIGIDO ✓

`apiService.ts` exporta `DeveloperDto` (`id, email, name, role, createdAt`) e `getDeveloperById(id): Promise<DeveloperDto>`.

`DeveloperDetail.tsx` importa `type DeveloperDto` do apiService e declara `type DeveloperDetail = DeveloperDto;` — um alias, não uma redefinição do contrato. Não há mais interface local duplicando os 5 campos (eliminada a duplicação apontada em `DeveloperDetail.tsx:43-60`).

### 3. Rótulos associados programaticamente aos valores — CORRIGIDO ✓

Cada linha do card agora usa `<label htmlFor="field-X">` combinado com `<p id="field-X">` (X = id, email, name, role, createdAt). A associação rótulo↔valor atende leitores de tela (via htmlFor/id), suprindo a falta de `htmlFor`/`aria-labelledby`/`aria-describedby` apontada em `DeveloperDetail.tsx:275-302`.

## CA3 (spec.md linha 26)

Continuou atendido ✓

| Exigência CA3 | Situação | Evidência |
|---|---|---|
| Exibe id | atendido | `<label htmlFor="field-id">` + `<p id="field-id">{developer.id}</p>` |
| Exibe email | atendido | `<label htmlFor="field-email">` + `{developer.email}` |
| Exibe nome | atendido | `<label htmlFor="field-name">` + `{developer.name}` |
| Exibe role | atendido | `<label htmlFor="field-role">` + `{developer.role}` |
| Exibe createdAt | atendido | `<label htmlFor="field-createdAt">` + `formatDate(developer.createdAt)` |
| NÃO exibe access token | atendido | `DeveloperDto` sem o campo; componente não referencia accessToken |
| NÃO exibe githubAccountId | atendido | `DeveloperDto` sem o campo |
| NÃO exibe repositórios | atendido | não renderizado |
| NÃO exibe demandas | atendido | não renderizado |

O teste `DeveloperDetail.test.tsx` valida diretamente: presença dos 5 campos básicos e ausência de access token, githubAccountId, repositórios e demandas.

## Arquitetura (docs/architecture.md)

Respeitada ✓

| Padrão | Situação | Evidência |
|---|---|---|
| Componente funcional + hooks | atendido | `useParams`, `useNavigate`, `useQuery`, `useState` |
| Estilos inline (`style`) | atendido | todos os blocos usam `style={...}` com `CSSProperties` |
| Tokens modo claro | atendido | importados de `./developer.tokens`, sem hardcode |
| apiService camada única | atendido | `getDeveloperById` usa `this.request` (token do localStorage + `Authorization: Bearer`) |
| React Router v6 | atendido | `useParams`/`useNavigate`; rota `/developers/:id` em `App.tsx` com `AuthLayout` |
| TanStack Query | atendido | `useQuery` com `retry: false`, `enabled: !!id` |
| Acessibilidade (labels) | atendido | `label htmlFor` + `p id` em cada campo |
| Nomes EN / UI PT-BR | atendido | identificadores em inglês; textos da UI em português |

## Regressão de funcionalidade existente

Não houve ✓. O diff é puramente aditivo:

- `App.tsx`: adiciona import e rota (não altera rotas existentes).
- `apiService.ts`: adiciona `DeveloperDto` e `getDeveloperById` (não altera funções existentes).
- `DeveloperDetail.tsx`, `DeveloperDetail.test.tsx`, `developer.tokens.ts`: arquivos novos.

## Execução de testes

Não executável neste ambiente (shell com permissão negada). A revisão se baseia em leitura estática do diff, que mostra a implementação coerente com o teste e com os padrões da arquitetura. Recomendo rodar `cd apps/web && npx vitest run src/features/developers/DeveloperDetail.test.tsx` localmente antes de aceitar o PR (mesma recomendação da rodada 1).

## Sugestões (não bloqueiam)

Mantidas da rodada 1, sem impacto no veredito:

- `role="heading"` no `<h1>` é redundante (o `h1` já expõe esse papel nativamente).
- Teste acoplado ao formato de data `formatDate` (`\d{2}/\d{2}/\d{4}`) e à URL `/developers/dev-1` da `apiService.request` — podem quebrar em refatoração sem mudança de funcionalidade.
- Interface chamada `DeveloperDetail` com o mesmo nome do componente gera leve confusão tipo/valor; considerar renomear para `DeveloperDto` diretamente.
- Não há estado "vazio / não encontrado" distinto do erro de rede/servidor (404 renderizado como erro genérico).

## Conclusão

Todos os 3 apontamentos da rodada 1 foram corrigidos. CA3 continua atendido (exibe id, email, nome, role, createdAt; não exibe access token, githubAccountId, repositórios, demandas). A arquitetura está respeitada e não há regressão de funcionalidade existente.

**Veredito: APROVADO.** Como não há apontamento pendente, não existe rodada 3 (conforme `.agents/rules/utf-rules.md`, seção 2).

---

Nota de gravação: este agente é somente leitura para código (aponta, não corrige). Este parecer deve ser gravado em `specs/016-consultar-contas-desenvolvedores/reviews/tarefa-04-codigo-r2.md` sem edições.
