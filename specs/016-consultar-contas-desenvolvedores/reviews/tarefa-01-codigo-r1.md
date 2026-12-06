# Parecer de Código — Tarefa 1

**Veredito:** APONTAMENTS

## Contexto

Issue 16 (US14 — Consultar contas de Desenvolvedores), Tarefa 1 — Backend: endpoint `GET /developers` (listagem com paginação e busca), cobrindo CA1 e CA4. Rodada de revisão 1. Revisão somente leitura contra `docs/architecture.md`.

## Conformidade com a arquitetura (régua: docs/architecture.md)

O código da tarefa respeita os padrões estruturais declarados:

- **ID6 — Separação estrita de camadas:** `DevelopersController` → `DevelopersService.listDevelopers(dto)` → `DevelopersRepository.findManyDevelopers` → `PrismaService`. Nenhum controller acessa Prisma diretamente; o service usa o repositório. ✅
- **ID7 — DTOs + ValidationPipe:** `DeveloperListDto` (query params, class-validator) e `DeveloperDto` (resposta, `@ApiProperty`). `ValidationPipe` global registrado via `APP_PIPE` em `app.module.ts` (`transform: true, whitelist: true, forbidNonWhitelisted: true`). ✅
- **ID8 — Prisma via repositórios:** `DevelopersRepository` injeta `PrismaService` e encapsula as queries; o service não toca Prisma. ✅
- **ID9 — JWT + Roles/Guards:** endpoint protegido com `@UseGuards(JwtAuthGuard)` + `@Roles(Role.Admin)`; `JwtAuthGuard`/`RolesGuard`/`AuthGuard` registrados globalmente via `APP_GUARD` (ordem correta: Auth antes de Roles, evitando 500 por `role` indefinido). A não-Admin recebe 403 via `RolesGuard` (cobre CA2, fora do escopo desta tarefa). ✅
- **ID10 — Interceptor + filtro globais:** `TransformInterceptor` (`APP_INTERCEPTOR`) embrulha `{ data }` e `AllExceptionsFilter` (`APP_FILTER`) captura exceções. ✅

## Escopo ("toque apenas nos arquivos desta tarefa")

Todos os arquivos são novos dentro de `apps/api/src/modules/developers/` e `apps/api/test/`, exceto `apps/api/src/app.module.ts`, que recebeu apenas a importação e o registro de `DevelopersModule` (fio de wiring obrigatório do NestJS para montar o novo módulo). Nenhuma lógica de negócio pré-existente foi alterada. ✅

## Execução dos testes

Comando do despacho executado com sucesso:
`cd apps/api && npx vitest run --config ./vitest.config.e2e.ts test/developers.list.e2e-spec.ts`

Resultado: **1 test file passed, 4 tests passed** — CA1 (listagem com campos `id, email, nome, role, createdAt`), CA1 (paginação `page`/`limit`), CA1 (busca `q`) e CA4 (lista vazia `[]` sem erro). O teste usa JWT stateless (`sub` inexistente no banco), válido porque `JwtStrategy.validate` não consulta o banco.

## Apontamentos (bloqueiam)

1. **Identificador em português no DTO de resposta (`nome` em vez de `name`)** — `apps/api/src/modules/developers/dto/developer.dto.ts:16` (campo `nome`) e `apps/api/src/modules/developers/developers.service.ts:38` (mapeamento `nome: dev.name`).
   - Regra violada: `docs/architecture.md`, Seção 3 (Glossário) — a entidade `Developer` declara o atributo `name` (em inglês); também o item de revisão "Nomes em inglês (identificadores)".
   - Prejuízo concreto: o contrato da API (Swagger/OpenAPI vivo e corpo da resposta de `GET /developers`) expõe `nome`, enquanto o modelo de domínio e o glossário declaram `name`. O front-end deriva tipos do endpoint vivo e espelharia `nome`, gerando divergência entre o contrato da API, o glossário e o restante da API (que usa inglês). Inconsistência no contrato.
   - Nota de escopo: o texto da tarefa e da spec usam "nome", pelo que há conflito entre a spec/tarefa e o `architecture.md`. Cabe ao usuário decidir: (a) renomear o DTO para `name` (alinhar ao glossário) ou (b) manter `nome` e atualizar o glossário. Este revisor não altera arquivo.

## Sugestões (não bloqueiam)

- Paginação sem `meta.total`: o `TransformInterceptor` embrulha a resposta como `{ data }` e o repositório não retorna contagem total. CA1 menciona "suporte a paginação"; sem `total` o front-end não consegue renderizar controles de paginação. Sugerir retornar a contagem total (ex.: `findMany` + `count`) e incluir `meta` no envelope. (Divergência pré-existente do ID10, que declara `{ data, meta?, timestamp, path }`.)
- Envelope de erro inconsistente: o `AllExceptionsFilter` devolve a resposta bruta de `HttpException` (ex.: falha de validação) sem `timestamp`/`path` e fora do envelope `{ data }`. O ID10 declara `{ statusCode, error, message, timestamp, path }`. (Pré-existente.)
- Chave JWT fixa (dummy) escrita no arquivo de teste (`test/developers.list.e2e-spec.ts`, `JWT_SECRET = 'HRph5D4...'`). É um fixture de teste, não segredo de produção — sem prejuízo concreto em produção. Sugerir variável de ambiente para testes, se o repo passar a versionar segredos de teste.
- Redundância de guarda: o controller declara `@UseGuards(JwtAuthGuard)` embora `JwtAuthGuard` já esteja registrado globalmente via `APP_GUARD` em `app.module.ts`. Funcionalmente inofensivo (defesa em profundidade), mas redundante.

## Observações fora do escopo deste diff (pré-existentes, candidatas a Issue de manutenção)

- `architecture.md` ID10 declara envelope `{ data, meta?, timestamp, path }`, mas o `TransformInterceptor` só produz `{ data }` (sem `meta`/`timestamp`/`path`) e o filtro de erro não adiciona `timestamp`/`path`. Não foi introduzido por este diff.
- `main.ts` não registra pipes/filtros/interceptors/guards diretamente; eles estão via tokens `APP_*` em `app.module.ts` — equivalente funcional, mas divergente da declaração da Seção 2.1 do `architecture.md` (que aponta `main.ts`).
- Decisão registrada no `architecture.md` §11: `JWT_EXPIRES_IN` não é aplicado no `JwtModule.registerAsync` (falta `signOptions: { expiresIn }`); expiração real do token ainda não implementada. Pré-existente.

---

**Resumo para o usuário:** a implementação da Tarefa 1 está arquiteturalmente correta (camadas, DTOs, repositório, guards globais, interceptor/filtro, escopo respeitado) e os 4 testes e2e passam. O único apontamento contra o `architecture.md` é o campo `nome` (português) no `DeveloperDto`, que diverge do glossário (`name`, inglês) — cabe ao usuário aceitar ou recusar na triagem. O restante são sugestões e observações pré-existentes.

**Limitação do ambiente:** não consegui persistir o arquivo diretamente (o sandbox bloqueia gravação de arquivos via shell). Salve este conteúdo em `specs/016-consultar-contas-desenvolvedores/reviews/tarefa-01-codigo-r1.md`.
