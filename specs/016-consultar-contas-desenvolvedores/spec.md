---
issue: 16
status: rascunho   # rascunho | aprovada
---

# US14 — Consultar contas de Desenvolvedores

## O problema

O Admin da plataforma precisa prestar suporte básico aos Desenvolvedores cadastrados, mas hoje não há como consultar as contas existentes. Sem isso, o Admin não consegue identificar quem são os usuários da plataforma nem validar problemas de acesso ou cadastro.

## A história

**Como** Admin da plataforma, **quero** consultar as contas de Desenvolvedores cadastradas, **para que** eu possa prestar suporte básico aos usuários da plataforma.

<!-- O mesmo texto da story no `docs/prd.md`. Se divergir, o PRD é quem manda. -->

## Critérios de aceite

<!-- ✅ O teste de cada critério: você consegue imaginar um teste automatizado que o prove?
     Se não, ele está vago demais. "O pagamento deve funcionar bem" não é critério.
     Numere-os: o `plan.md` e os pareceres de revisão citam esses números. -->

- [ ] **CA1 — Dado** que sou Admin autenticado, **quando** consulto a listagem de contas de Desenvolvedores (GET /developers com paginação e busca opcional por email ou nome), **então** consigo visualizar informações básicas necessárias para identificá-los (id, email, nome, role, data de criação), em ordem não definida, com suporte a busca e paginação.
- [ ] **CA2 — Dado** que sou Desenvolvedor (não Admin), **quando** tento consultar a listagem de contas de Desenvolvedores, **então** o acesso é impedido com resposta 403 Forbidden.
- [ ] **CA3 — Dado** que sou Admin autenticado, **quando** consulto uma conta específica de Desenvolvedor (GET /developers/:id), **então** consigo visualizar as informações básicas da conta mas **não** tenho acesso ao conteúdo dos Repositórios, Demandas ou credenciais externas (access token, githubAccountId) daquele Desenvolvedor.
- [ ] **CA4 — Dado** que não há nenhum Desenvolvedor cadastrado, **quando** consulto a listagem, **então** recebo um array vazio (lista vazia) sem erro.

<!-- ⚠️ Todo caso de abandono da seção abaixo precisa reaparecer aqui como critério.
     Só o critério vira teste; o que fica só na prosa não é verificado por ninguém. -->

## Fora de escopo

<!-- O que esta história deliberadamente NÃO faz. É isto que impede a spec de inchar
     no meio do caminho, e é contra isto que o auditor final confere o diff. -->

- Cadastro, edição ou exclusão de contas de Desenvolvedor (apenas consulta).
- Alteração de role de Desenvolvedor para Admin ou vice-versa.
- Consulta de Repositórios, Demandas ou credenciais externas de qualquer Desenvolvedor.
- Exportação da listagem (CSV, Excel, etc.).
- Notificações ou comunicação com os Desenvolvedores.

## Abandono no meio

<!-- O raciocínio, em prosa, que gerou os critérios de abandono acima.
     Se `docs/user-flows.md` tem jornada desta história, cada nó vermelho entra aqui.
     Perguntas que costumam achar o buraco: o que acontece se a pessoa fechar a aba
     agora? se a conexão cair? se a sessão expirar no meio? se a resposta do outro
     sistema nunca chegar? -->

Se a sessão do Admin expirar no meio da consulta, a API responde 401 e o front-end redireciona para o login (tratado globalmente pela US17 — não é critério desta história). Se a conexão cair durante a requisição, ocorre erro de rede tratado pela camada única de serviço da API (não é critério desta história). Uma lista vazia é um resultado válido (CA4), não um erro.

## Assume que

<!-- Premissas que ainda NÃO são verdade — o "seguir com substituto" do guia.
     Cada linha precisa de: (1) o que é mentira, (2) a Issue que a desfaz, e
     (3) um `// TODO #<issue>` no código. O auditor final confere as três. -->

| Premissa | Issue que fecha |
| --- | --- |
| O endpoint GET /developers (listagem) e GET /developers/:id (detalhe) ainda não existem no backend. | Esta Issue (#16) |
| O Developermodule já existe no backend com a entidade Developer mapeada no Prisma. | Issue anterior que criou a entidade Developer |
| O JwtAuthGuard e o RolesGuard já estão configurados globalmente (US17 — Issue #26). | Issue #26 (US17 — Entrar no sistema com JWT e controle de papéis) |

## Depende de

<!-- Issues que precisam estar na `main` antes desta. Se estiver vazio, apague a seção.
     Se o que falta não pode ser demonstrado para alguém que não programa, não é
     dependência: é fatia horizontal, e as duas histórias deveriam ser uma só. -->

- Issue #26 (US17 — Entrar no sistema com JWT e controle de papéis): proteção de rotas com JWT e RolesGuard já deve estar na `main`.

## Dúvidas em aberto

<!-- 🚪 Esta seção precisa estar VAZIA antes de você aprovar.
     Dúvida aberta aqui vira decisão inventada pelo implementador depois. -->

| # | Dúvida | Quem responde |
| --- | --- | --- |
