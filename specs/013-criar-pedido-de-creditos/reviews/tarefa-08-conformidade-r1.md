# Parecer do Revisor-Conformidade — Tarefa 8 (`GET /credit-packages`)

**VEREDITO: APROVADO**

---

## Resumo

A Tarefa 8 implementa o endpoint `GET /credit-packages` de forma conforme ao spec `specs/013-criar-pedido-de-creditos/spec.md` (status: aprovada), resolve a pendência P1 do auditor-final (o frontend `listCreditPackages()` agora tem o backend correspondente) e não introduz regressões nas rotas existentes nem comportamento fora do escopo da issue 13.

---

## Verificação item a item

### 1. Endpoint `GET /credit-packages` existe e lista apenas pacotes `active = true` ✅

- `apps/api/src/modules/credits/credits.controller.ts` (linhas 49–60): rota `@Get('credit-packages')` definida, delegando para `this.creditsService.listCreditPackages()`.
- `apps/api/src/modules/credits/credits.service.ts` (linhas 52–54): `listCreditPackages()` chama `this.creditsRepository.findActiveCreditPackages()`.
- `apps/api/src/modules/credits/credits.repository.ts` (linhas 49–54): consulta com `where: { active: true }` e `orderBy: { sortOrder: 'asc' }`. Apenas pacotes ativos são retornados, ordenados por `sortOrder`.

### 2. Endpoint protegido por JWT (autenticação obrigatória) ✅

- `apps/api/src/modules/credits/credits.controller.ts` (linhas 25–26): `@ApiBearerAuth()` e `@UseGuards(JwtAuthGuard)` aplicados no nível da classe `CreditsController`, portanto abrangem `GET /credit-packages` (e também `POST /credit-orders` e `GET /credit-orders/:id`).
- `apps/api/test/credits.e2e-spec.ts` (linhas 289–293): teste de auth espera `401` ao chamar `GET /credit-packages` sem token.

### 3. Resposta no padrão `{ data: [...] }` com os campos esperados pelo frontend ✅

- `apps/api/src/app.module.ts` (linhas 67–69): `TransformInterceptor` registrado como `APP_INTERCEPTOR` global.
- `apps/api/src/transform/transform.interceptor.ts` (linhas 10–22): envolve toda resposta em `{ data }` (interface `Envelope<T>`).
- `apps/api/src/modules/credits/dto/credit-package.response.dto.ts` (NOVO, linhas 4–40): DTO com todos os campos que o frontend espera — `id`, `name`, `creditsAmount`, `priceCents`, `active`, `sortOrder` — cada um com `@ApiProperty`.
- `apps/api/test/credits.e2e-spec.ts` (linhas 251–287): valida `body.data` com tamanho 2, ordenação por `sortOrder` asc, e presença de todos os campos.

### 4. Pacotes inativos não aparecem ✅

- Filtro `where: { active: true }` no repositório (linha 51 de `credits.repository.ts`).
- Teste e2e (linha 286): confirma que o pacote inativo (`pacoteInativo`) não está em `body.data`.

### 5. Sem regressão nas rotas existentes ✅

- `POST /credit-orders` (linhas 31–47 do controller) e `GET /credit-orders/:id` (linhas 62–74) permanecem inalteradas.
- Os testes e2e existentes para essas rotas continuam presentes no arquivo de teste.

### 6. Sem comportamento fora do escopo da issue 13 ✅

- `listCreditPackages` é uma operação apenas de leitura (`findMany`). Não cria pagamento, não altera saldo, não cadastra/edita pacotes.
- Isso respeita o "Fora de escopo" do spec (linha 30: cadastro e edição de Pacotes pelo Admin estão fora de escopo; os pacotes vêm do seed).

---

## Relação com os Critérios de Aceite CA1–CA5

A Tarefa 8 não reimplementa CA1–CA5 (esses já foram cobertos em tarefas anteriores: criação do pedido em `Aguardando pagamento`, bloqueio de pacote inexistente/inativo, saldo inalterado, isolamento por desenvolvedor, persistência do pedido em abandono). O que a Tarefa 8 prova é o **prerequisito funcional** para que o fluxo "escolher um pacote disponível → criar pedido" funcione end-to-end: o desenvolvedor autenticado pode listar os pacotes ativos e escolher um para passar ao `POST /credit-orders`.

Todos os CA1–CA5 continuam válidos e intactos; a Tarefa 8 não os quebra.

---

## Conclusão

A implementação da Tarefa 8 está **de acordo com o spec** `specs/013-criar-pedido-de-creditos/spec.md`, resolve a pendência P1 do auditor-final e não apresenta não-conformidades, regressões nem escopo extrapolado.

**Não há necessidade de correção. A Tarefa 8 está apta a seguir para o Pull Request.**
