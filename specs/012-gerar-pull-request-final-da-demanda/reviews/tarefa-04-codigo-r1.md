# Pareser de Código — Tarefa 4

**Veredito:** APROVADO

## Apontamentos (bloquem)

Nenhum.

## Sugestões (não bloqueiam)

1. **`GerarPrDto` definido mas não utilizado** — `apps/api/src/modules/demands/dto/gerar-pr.dto.ts:9`. A classe está vazia e não é importada nem usada pelo controller (o endpoint `POST /demands/:id/gerar-pr` não recebe `@Body()`, o identificador vem da rota `:id`). Não viola camada nem validação, é apenas código morto órfão. Sugestão: remover ou efetivamente usar como DTO de entrada.

2. **Consulta duplicada no repository (indireção de ganho mínimo)** — `apps/api/src/modules/demands/service.ts:200` já carrega a `Demand` completa via `findDemandByIdWithTasksAndResults` (usa `include`, não `select`, portanto os scalars `githubPrNumber`/`githubPrUrl` vêm no objeto). O serviço poderia checar `demand.githubPrNumber !== null` diretamente, evitando a segunda query `findPrReferenceByDemandId` (linhas 216-221). Não é violação de camada — ainda passa pelo repository — mas a nova abstraction lê dois campos já disponíveis. Sem prejuízo concreto mensurável; mantido como sugestão.

3. **Cast `as GerarPrResponseDto` redundante** — `apps/api/src/modules/demands/service.ts:220`. Após o `if (prExistente)`, o TypeScript já afunilou o tipo para `{ githubPrNumber, githubPrUrl }`, que é estruturalmente idêntico ao DTO. O cast é inofensivo, mas desnecessário.

## Observações fora do escopo deste diff (candidatas a Issue de manutenção)

1. **Esquema do banco não materializa o modelo `PullRequest` nem a UK exigida por RN06.** O `architecture.md` (glossário, seção 3; relação 16; diagrama ER) declara uma entidade `PullRequest` com `demandId UK FK → Demand` para garantir "no máximo um PR final por Demanda". O `schema.prisma` real armazena `githubPrNumber`/`githubPrUrl` como campos nullable diretamente em `Demand`, sem modelo `PullRequest` e sem constraint de unicidade. Isso é **pré-existente** — não está no `git diff` desta tarefa — portanto não entra como apontamento deste review, mas é candidata a Issue de manutenção para alinhar o schema ao SDD. A aplicação já cumpre RN06 em nível de serviço via o retorno antecipado da CA4.

## Resumo da conformidade verificada no diff

- **ID6 (camadas):** Controller → Service → Repository. O controller (`demands.controller.ts:88-93`) apenas delega ao service; o service (`demands.service.ts`) usa exclusivamente `this.demandsRepository`; o repository (`demands.repository.ts`) encapsula o Prisma via `this.prisma`. Nenhum controller acessa Prisma diretamente. ✅
- **ID7 (DTOs/validação):** `GerarPrResponseDto` usa `@ApiProperty`, `@IsInt`, `@IsString`; `GerarPrDto` é entrada vazia (param de rota). Nenhum DTO foi alterado de forma a quebrar a `ValidationPipe` global. ✅
- **ID8 (Prisma via repositórios):** `findPrReferenceByDemandId` vive no repository e usa `this.prisma.demand.findUnique`; o service não chama Prisma direto. ✅
- **RN06 / CA4 (idempotência):** a checagem de PR existente (service.ts:213-221) roda **antes** de qualquer criação/persistência de PR; quando há referência, retorna o existente sem chamar o GitHub nem sobrescrever `updateDemandPrReference`. Ordem correta: isolamento de propriedade → idempotência → validações → criação. ✅
- **Nomenclatura/pastas:** arquivos em `apps/api/src/modules/demands/` e teste em `apps/api/test/`, seguindo a estrutura por feature do SDD. ✅

---

Obs.: não foi possível executar `npm run test:e2e` nesta sessão (ferramenta de shell indisponível para o comando de teste), mas a revisão de estática acima cobre todos os itens da arquitetura solicitados.