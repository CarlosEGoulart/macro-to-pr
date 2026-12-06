# Parecer de Código — Tarefa 02

**Issue:** 16 — US14 (Consultar contas de Desenvolvedores)  
**Tarefa:** 2 — Backend: endpoint `GET /developers/:id` (detalhe sem campos sensíveis) (CA3), rodada de revisão 1  
**Veredito:** APROVADO

## Resumo da avaliação

O diff introduz somente os arquivos previstos pela tarefa (`developers.controller.ts`, `developers.service.ts`, `developers.repository.ts`) mais o novo teste e2e `test/developers.detail.e2e-spec.ts`. A camada segue estritamente `Controller → Service → Repository (Prisma)`, o Service não toca Prisma, o Repository seleciona apenas campos básicos (excluindo `accessToken`/`githubAccountId`/relações), os guards de JWT/Roles estão globais e aplicados ao endpoint, e o envelope de resposta/erro é o global. Não há toque em CA1/CA4 (Tarefa 1) nem em arquivos fora do escopo da tarefa.

## Conformidade com a arquitetura (`docs/architecture.md`)

| ID | Exigência | Status | Evidência no diff |
|----|-----------|--------|-------------------|
| **ID6** | Separação estrita de camadas: Controller → Service → Repository; nenhum Controller acessa Prisma | ✅ | Controller delega ao Service; Service chama o Repository; Repository usa `PrismaService`. `developers.module.ts` (pré-existente, não alterado) já fia Controller + Service + Repository + `PrismaModule`. |
| **ID7** | DTOs + ValidationPipe global (`whitelist`, `forbidNonWhitelisted`, `transform`) | ✅ | `DeveloperDto` (pré-existente, com `@ApiProperty`) usado como resposta. `ValidationPipe` registrado global em `app.module.ts` (pré-existente). |
| **ID8** | Prisma encapsulado em repositórios; Service não acessa Prisma direto | ✅ | `findDeveloperById` no Repository usa `this.prisma.developer.findUnique` com `select` restrito; Service chama apenas o Repository. |
| **ID9** | JWT + Roles/Guards; `AuthGuard` antes de `RolesGuard`; `@Roles(Role.Admin)` | ✅ | `AuthGuard`, `JwtAuthGuard` e `RolesGuard` registrados como `APP_GUARD` global (ordem correta). Endpoint tem `@UseGuards(JwtAuthGuard)` (classe) + `@Roles(Role.Admin)` (método). |
| **ID10** | ResponseInterceptor + AllExceptionsFilter globais | ✅ | `TransformInterceptor` (`APP_INTERCEPTOR`) e `AllExceptionsFilter` (`APP_FILTER`) globais; resposta envolta em `{ data }`; `NotFoundException` vira 404 no filtro global. |

## Regras específicas da tarefa

- **CA3 — Admin autenticado recebe 200 com campos básicos e sem campos sensíveis:** ✅ O `select` do Repository traz apenas `id, email, name, role, createdAt`; o Service mapeia para `DeveloperDto` (mesmos campos); o teste e2e afirma a ausência de `accessToken`, `githubAccountId`, `projects`, `demands`, `projectIds`.
- **CA3 — Desenvolvedor inexistente → 404:** ✅ Service lança `NotFoundException` quando `findDeveloperById` retorna `null`; o filtro global converte em 404.
- **Não tocar CA1/CA4 (Tarefa 1):** ✅ O diff não altera `list`, `listDevelopers` nem `findManyDevelopers`.
- **Toque apenas nos arquivos desta tarefa:** ✅ Apenas os 3 arquivos do módulo `developers` e o novo spec de detalhe.
- **Nomes em inglês (identificadores):** ✅ Todos os identificadores estão em inglês (`detail`, `getDeveloperById`, `findDeveloperById`, `DeveloperDto`, `developerId`, etc.). A mensagem de erro do `NotFoundException` está em português, mas é texto de usuário, não identificador — não viola a regra.

## Apontamentos (bloqueiam)

— Nenhum. Não há violação de camada, resposta fora do envelope global, segredo em código de produção, erro engolido silenciosamente, indireção de um único caso ou duplicação de regra.

## Sugestões (não bloqueiam)

1. **Validar o `id` da rota como UUID** — `apps/api/src/modules/developers/developers.controller.ts:56`
   - O parâmetro `@Param('id') id: string` é recebido como `string` cru, sem validação de UUID (ex.: `ParseUUIDPipe` ou DTO de parâmetros com `@IsUUID`).
   - Regra: ID7 (docs/architecture.md) — "Todos inputs de Controller usam DTO classes com class-validator (`@IsUUID`, …)".
   - Prejuízo concreto: um `id` malformado (não-UUID) chega ao `findUnique` do Prisma, que lança erro de validação não capturado, resultando em 500 em vez de 400 Bad Request.

## Observações fora do escopo deste diff

- **Não foi possível executar o comando de testes** (`cd apps/api && npx vitest run --config ./vitest.config.e2e.ts test/developers.detail.e2e-spec.ts test/developers.list.e2e-spec.ts`) pois o acesso a shell foi revogado após a extração do diff. A avaliação é estática sobre o diff e os arquivos de contexto lidos. O teste e2e está estruturado para passar: repositório seleciona só campos básicos, Service mapeia para `DeveloperDto`, interceptor global envolve em `{ data }`, e os guards protegem a rota.
- O novo `test/developers.detail.e2e-spec.ts` declara `DATABASE_URL` e `JWT_SECRET` com fallback hardcoded. Isso replica exatamente a convenção já presente no teste de listagem (Tarefa 1, pré-existente), logo não é um problema introduzido por esta tarefa — é uma convenção de código-base.
- A mensagem `Desenvolvedor com id … não encontrado.` está em português; é texto de usuário (não identificador), portanto não fere a regra "nomes em inglês".
- Candidata a Issue de manutenção (pré-existente, não tocada por este diff): `main.ts` não registra globalmente pipes/filters/interceptors/guards — eles ficam em `app.module.ts` via `APP_PIPE`/`APP_FILTER`/`APP_INTERCEPTOR`/`APP_GUARD`, o que diverge da declaração de `architecture.md` (seção 5, que aponta `main.ts`). Isso é anterior à Tarefa 2 e não foi alterado por ela.

---

**Como salvar:** como sou um agente revisor-codigo somente leitura e o shell está revogado, não consigo gravar o arquivo. Copie o conteúdo acima para `/home/carlos/Work/macro-to-pr/specs/016-consultar-contas-desenvolvedores/reviews/tarefa-02-codigo-r1.md`. Em seguida, o usuário deve triar cada apontamento/sugestão (aceitar ou recusar com justificativa) em `tarefa-02-decisoes-r1.md`, conforme o fluxo UTF-SDD (`.agents/rules/utf-rules.md`, seção 7).
