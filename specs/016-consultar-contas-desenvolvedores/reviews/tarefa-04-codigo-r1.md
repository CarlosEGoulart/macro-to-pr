# Parecer de Código — Tarefa 4

**Veredito:** APONTAMENTOS

## Contexto

Revisão somente leitura do diff `git diff 599213f320953566fa198af37234c50c978c1458` contra `docs/architecture.md` e `specs/016-consultar-contas-desenvolvedores/spec.md` (CA3). Arquivos tocados pela tarefa:

- `apps/web/src/App.tsx` — rota `/developers/:id`
- `apps/web/src/features/auth/apiService.ts` — `getDeveloperById`
- `apps/web/src/features/developers/DeveloperDetail.tsx` — novo componente
- `apps/web/src/features/developers/DeveloperDetail.test.tsx` — novo teste

Limitação: não foi possível executar `npx vitest run src/features/developers/DeveloperDetail.test.tsx` neste ambiente (shell com permissão negada). O parecer é baseado em leitura estática do diff e dos padrões declarados em `docs/architecture.md` (inline styles, tokens modo claro, apiService única, React Router v6, TanStack Query, acessibilidade, nomes EN / UI PT-BR).

## O que está de acordo com a arquitetura

- Componente React funcional com hooks (`useParams`, `useNavigate`, `useQuery`, `useState`). ✓
- Estilos inline (`style`) compatíveis com jsdom. ✓
- Design tokens do modo claro declarados no componente, espelhando `docs/design-tokens.md` (primária `#6164F1`, superfície-card `#FFFFFF`, texto `#111827`, etc.). ✓
- `apiService` como camada única de API; `getDeveloperById` chama `this.request`, que lê `localStorage.getItem('token')` e injeta `Authorization: Bearer <token>`. ✓
- Roteamento React Router v6: rota `<Route path="/developers/:id" element={<AuthLayout><DeveloperDetail /></AuthLayout>} />` em `App.tsx`. ✓
- TanStack Query (`useQuery`) para dados, com `retry: false` e `enabled: !!id`. ✓
- Nomes de identificadores em inglês; textos da UI em português (PT-BR). ✓
- CA3 respeitado: o componente renderiza apenas id, email, nome, role, createdAt; não renderiza access token, githubAccountId, repositórios nem demandas. ✓
- Toque restrito aos arquivos desta tarefa. ✓
- Nenhuma regressão óbvia de funcionalidade existente no diff. ✓

## Apontamentos (bloqueiam)

### 1. Duplicação de design tokens — `DeveloperDetail.tsx:31-51`

O componente redefine todos os tokens (cores, espaçamento, tipografia) que já estão declarados em `DevelopersList.tsx`, `Header.tsx` e `Sidebar.tsx`. Cada tela duplica o mesmo conjunto de valores.

- Regra violada: `docs/architecture.md` — "duplicação de regra que já existe em outro lugar do repo (procure antes de afirmar que não existe)".
- Prejuízo concreto: alterar um token global (ex.: cor primária, espaçamento base) exige editar 4+ arquivos manualmente; risco alto de inconsistência visual e de esquecer um arquivo, produzindo telas com tokens divergentes.

### 2. Tipo `DeveloperDetail` duplica o contrato de `apiService.getDeveloperById` — `DeveloperDetail.tsx:43-60`

A interface local `DeveloperDetail` é idêntica ao tipo de retorno de `apiService.getDeveloperById` (id, email, name, role, createdAt). Dois locais declaram o mesmo contrato.

- Regra violada: `docs/architecture.md` — duplicação de regra/tipo que já existe em outro lugar.
- Prejuízo concreto: se o DTO do backend mudar (ex.: acrescentar campo, renomear atributo), o tipo do componente fica desatualizado silenciosamente; o TypeScript não avisa porque os tipos não são compartilhados.

### 3. Acessibilidade: rótulos de campo não associados programaticamente aos valores — `DeveloperDetail.tsx:275-302`

Cada linha do card usa `<p style={fieldLabelStyle}>` para o rótulo (ID, E-mail, Nome, Role, Criado em) e `<p style={fieldValueStyle}>` para o valor, sem `<label htmlFor>` nem `aria-labelledby`/`aria-describedby` associando rótulo a valor.

- Regra violada: item de missão "Acessibilidade (contraste, teclado, leitor de tela, labels claros)".
- Prejuízo concreto: usuário de leitor de tela ou navegação por teclado não consegue associar qual valor pertence a qual rótulo; o card se torna uma lista de textos sem estrutura semântica de dados.

## Sugestões (não bloqueiam)

- `role="heading"` no `<h1>` é redundante: o elemento `h1` já expõe papel de heading nativamente.
- O teste `getAllByText(/\d{2}\/\d{2}\/\d{4}/)` está acoplado ao formato de data exibido por `formatDate`; se esse formato mudar, o teste quebra sem que a funcionalidade tenha mudado.
- O teste `chama a API com o ID correto` espia `apiService.request` para confirmar a URL `/developers/dev-1`; está acoplado a detalhe de implementação da camada de serviço e pode quebrar em refatoração da `apiService`.
- A interface chamada `DeveloperDetail` com o mesmo nome do componente gera confusão entre tipo e valor; sugerir renomear para `DeveloperDto` ou `DeveloperBasic`.
- O estado 404 (desenvolvedor não encontrado) é renderizado como erro genérico (`error.message`). Não há um estado "vazio / não encontrado" distinto do erro de rede/servidor, embora a spec trate 404 como caso de consulta sem resultado.

## Observações fora do escopo deste diff

- Nenhuma das infraestruturas de tokens compartilhados existe ainda no repo (cada componente reinventa os tokens). Candidata a Issue de manutenção: extrair `designTokens` para um módulo `shared/` e importar em `DeveloperDetail`, `DevelopersList`, `Header` e `Sidebar`.
- O `.gitignore` ainda não existe no repo (mencionado em `architecture.md` seção 8 como pendente da Entrega 2); segredo de ambiente ainda não está travado por git.
- Não foi possível executar a suíte de vitest deste componente por restrição de shell no ambiente de revisão; recomendo rodar localmente antes de aceitar o PR.

---

**Nota de gravação:** este agente é somente leitura para gravação (shell write foi rejeitado com `permission.rejected`; `execute` não acessa filesystem). O conteúdo acima é o parecer íntegro; deve ser copiado para `/home/carlos/Work/macro-to-pr/specs/016-consultar-contas-desenvolvedores/reviews/tarefa-04-codigo-r1.md` sem edições. Não houve alteração de nenhum arquivo de produção.
