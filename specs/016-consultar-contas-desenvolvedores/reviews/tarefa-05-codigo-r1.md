# Parecer de Código — Tarefa 05

**Veredito:** APONTAMENTOS

## Apontamentos (bloqueiam)

### 1. Duplicação de responsabilidade do papel do usuário: `App.tsx` decodifica o JWT sozinho em vez de consumir o `AuthContext` existente (`main.tsx`) — `apps/web/src/App.tsx:11-37`

**Regra violada:** `docs/architecture.md` — seção "Decisões de Arquitetura Registradas" (o front já possui `AuthProvider`/`useAuth` com `role` em `main.tsx`, e `login(role)` é definido após o fluxo OAuth); e a regra geral do revisor-código de não duplicar regra que já existe em outro lugar do repo / não criar abstração para um caso só.

**Prejuízo concreto:** Duas fontes da verdade para o papel do usuário. O `AuthProvider` já encapsula `role` e é o ponto onde `login(role)` é definido após o OAuth. O componente `AdminOnly` ignora esse contexto e implementa seu próprio `getUserRole()` via `atob` sobre o payload do JWT. Se o contexto for populado de forma diferente do payload do token (ou vice-versa), a UI e o estado de autenticação divergem. É indireção sem ganho sobre o que já existe.

### 2. Mensagem de "Acesso negado" não é anunciada a leitores de tela — `apps/web/src/App.tsx:45-61`

**Regra violada:** `docs/architecture.md` — requisito de acessibilidade "leitor de tela".

**Prejuízo concreto:** Um usuário que depende de leitor de tela não recebe aviso quando é bloqueado ao tentar acessar `/developers` ou `/developers/:id`. O `<div>` sem `role`/`aria-live` não é anunciado automaticamente na mudança de rota, deixando a pessoa sem feedback sobre por que a tela não apareceu.

## Sugestões (não bloqueiam)

- Exportar `AdminOnly` (ou movê-lo para `shared/components`) para reutilização em outras rotas administrativas no futuro, em vez de deixá-lo acoplado a `App.tsx`.
- O teste de proteção de rota usa navegação imperativa (`window.history.pushState` + `PopStateEvent`) em vez do `MemoryRouter` já presente no mesmo arquivo; é mais frágil em jsdom. Considerar rotear via `MemoryRouter` para maior robustez.
- O import `import App from '../../App.tsx'` com extensão funciona no Vite, mas é inconsistente com imports sem extensão usados nos outros componentes.

## Observações fora do escopo deste diff

- Nenhuma regressão: todos os 139 testes do web passam (`npx vitest run` — 15 arquivos, 139 testes); a funcionalidade existente não foi alterada.
- O decode de JWT no frontend confia no payload do token; a proteção real de CA2 (resposta 403 do backend) é feita pelo `@Roles` + `RolesGuard` do NestJS, que está fora deste diff.
- O diff toca apenas nos arquivos previstos pela tarefa (`App.tsx` e `DevelopersList.test.tsx`); não há toque em arquivos fora do escopo.
- Componentes funcionais com hooks, estilos inline (`style`) para jsdom, design tokens do modo claro, `apiService` como camada única de API (injeta `Authorization: Bearer <token>` do `localStorage`), React Router v6 e TanStack Query estão todos respeitados no escopo desta tarefa. Nomes em inglês para identificadores e textos da UI em português (PT-BR) também são mantidos.

---

**Nota de gravação:** este agente é somente leitura para gravação (shell write foi rejeitado com `permission.rejected`; `execute` não acessa filesystem). O conteúdo acima é o parecer íntegro; deve ser copiado para `/home/carlos/Work/macro-to-pr/specs/016-consultar-contas-desenvolvedores/reviews/tarefa-05-codigo-r1.md` sem edições.
