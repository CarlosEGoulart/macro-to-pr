# Parecer de Código — Tarefa 1

**Veredito:** APROVADO

## Contexto

Issue 16 (US14 — Consultar contas de Desenvolvedores), Tarefa 1 — Backend: endpoint `GET /developers` (listagem com paginação e busca), cobrindo CA1 e CA4. Rodada de revisão 2. Revisão somente leitura contra `docs/architecture.md`.

O apontamento da rodada 1 (renomear `nome` para `name` no `DeveloperDto`, alinhado ao glossário do `architecture.md`) foi aceito na triagem (`tarefa-01-decisoes-r1.md`). Esta rodada verifica se a correção foi aplicada e se não houve regressão.

## Verificação do apontamento da rodada 1

1. **Campo `name` no `DeveloperDto`** — `apps/api/src/modules/developers/dto/developer.dto.ts:16`: `name: string;`. Corrigido. ✅
   - O glossário de `docs/architecture.md` (Seção 3, linha 147) declara o atributo `name` da entidade `Developer`. O DTO agora espelha exatamente esse nome.
   - As únicas ocorrências de "nome" restantes são texto de documentação em português (descrições do `@ApiProperty` e comentários), não identificadores de campo — sem prejuízo ao contrato.

2. **Mapeamento no `developers.service.ts`** — `apps/api/src/modules/developers/developers.service.ts:38`: `name: dev.name`. Corrigido. ✅

3. **Teste e2e** — `apps/api/test/developers.list.e2e-spec.ts`: o `toMatchObject` espera `name: expect.any(String)` e os desenvolvedores de fixture são criados com `name: ...`. Corrigido. ✅

## Conformidade com a arquitetura (ID6–ID10)

- **ID6 — Separação estrita de camadas:** `DevelopersController` → `DevelopersService.listDevelopers(dto)` → `DevelopersRepository.findManyDevelopers` → `PrismaService`. Nenhum controller acessa Prisma diretamente. ✅
- **ID7 — DTOs + ValidationPipe:** `DeveloperListDto` (query params com class-validator) e `DeveloperDto` (resposta com `@ApiProperty`). ✅
- **ID8 — Prisma via repositórios:** `DevelopersRepository` injeta `PrismaService` e encapsula as queries; o service não toca Prisma. ✅
- **ID9 — JWT + Roles/Guards:** endpoint protegido com `@UseGuards(JwtAuthGuard)` + `@Roles(Role.Admin)` (somente Admin). ✅
- **ID10 — Interceptor + filtro globais:** resposta envolta em `{ data }` pelo `TransformInterceptor` global; exceções capturadas pelo `AllExceptionsFilter`. ✅

## Execução dos testes

Comando do despacho executado:
`cd apps/api && npx vitest run --config ./vitest.config.e2e.ts test/developers.list.e2e-spec.ts`

Resultado: **1 test file passed, 4 tests passed** (CA1 listagem, CA1 paginação, CA1 busca, CA4 lista vazia). ✅

## Escopo ("toque apenas nos arquivos desta tarefa")

O diff toca apenas:
- `apps/api/src/modules/developers/*` (arquivos novos da tarefa),
- `apps/api/src/app.module.ts` (importação/registro de `DevelopersModule` — wiring obrigatório do NestJS, sem lógica de negócio),
- `apps/api/test/developers.list.e2e-spec.ts` (teste da tarefa),
- artefatos de revisão da rodada 1 em `specs/016-*/reviews/`.

Nenhuma lógica pré-existente fora da tarefa foi alterada. Não há regressão. ✅

## Apontamentos (bloqueiam)

Nenhum. O apontamento da rodada 1 foi integralmente corrigido.

## Sugestões (não bloqueiam)

- Paginação sem `meta.total`: o repositório não retorna a contagem total, então o front-end não consegue renderizar controles de paginação completos. (Divergência pré-existente do ID10, que declara `{ data, meta?, timestamp, path }`.)
- O `TransformInterceptor` produz apenas `{ data }` (sem `meta`/`timestamp`/`path`); o filtro de erro não adiciona `timestamp`/`path`. Pré-existente, não introduzido por este diff.

## Observações fora do escopo deste diff

- Envelope de resposta `{ data }` vs declaração `{ data, meta?, timestamp, path }` do ID10 — pré-existente.
- Chave JWT fixa (dummy) no arquivo de teste — fixture de teste, não segredo de produção.

---

**Resumo para o usuário:** o apontamento da rodada 1 (`nome` → `name`) foi integralmente corrigido no `DeveloperDto`, no mapeamento do `developers.service.ts` e no teste e2e. A arquitetura (ID6–ID10) é respeitada, não houve regressão e apenas arquivos da tarefa foram tocados. Os 4 testes e2e passam.

**Veredito:** APROVADO. Não existe rodada 3.
