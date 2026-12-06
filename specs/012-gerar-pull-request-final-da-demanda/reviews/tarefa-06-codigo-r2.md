# Parecer de Código — Tarefa 6

**Veredito:** APROVADO

## Contexto do diff

O `git diff 808c97fa5b44b80c4aeeba90b529ce8dbc2c83b6` contém um arquivo novo de implementação de teste:

- `apps/api/test/demands.ca6-isolamento-outro-dev.e2e-spec.ts` (249 linhas, novo)

Os demais arquivos staged na working tree (`tarefa-06-codigo-r1.md`, `tarefa-06-conformidade-r1.md`, `tarefa-06-decisoes-r1.md`) são artefatos de revisão da rodada 1, não código de produção, e não integram o escopo desta revisão.

A verificação de dono da demanda já existia na linha de base (`demands.service.ts:206-211`, `throw new ForbiddenException('Você não tem permissão para gerar o PR desta demanda.')`) e não foi alterada por esta tarefa. A tarefa 6 adiciona o teste de integração CA6.

## Apontamentos da rodada 1 — verificação de correção (rodada 2)

### 1. Identificadores em português → inglês (apontamento r1, código) — CORRIGIDO

O teste r1 usava `desenvolvedorDono`, `desenvolvedorOutro`, `githubAccountDono`, `accessTokenOutroDev`. Na versão atual do diff, todos foram renomeados para inglês:

- `developerOwner` (linhas 92, 116)
- `otherDeveloper` (linhas 192, 201)
- `githubAccountOwner` (linha 82)
- `githubAccountOther` (linha 182)
- `otherDeveloperAccessToken` (linhas 38, 201)
- `demandId`, `PREFIX`, `app`, `prisma`, `jwtService` — já em inglês

Não resta nenhum identificador em português no teste. Comentários e strings de dados (ex.: `name: 'Dev Dono CA6'`, mensagem `não tem permissão` no `expect`) são texto exposto ao usuário/dados de teste, não identificadores de código, e permanecem válidos em português, conforme já aceito na r1.

### 2. Nome em inglês respeitado nos identificadores — CORRIGIDO

Todos os nomes de variáveis e constantes do teste seguem o padrão inglês estabelecido pelos testes CA1–CA5 existentes (`developer`, `githubAccount`, `developerId`, `accessToken`). Consistência mantida.

### 3. Arquitetura respeitada (ID6–ID10) — MANTIDO, sem violações

- **ID6 (Separação de camadas):** o teste é e2e e constrói a aplicação via `Test.createTestingModule({ imports: [AppModule] })`, passando pelos Controllers → Services → Repositórios. Nenhum controller acessa Prisma diretamente.
- **ID8 (Prisma via repositórios):** o isolamento de dono está em `demands.service.ts:206-211`, que usa `this.demandsRepository.findDemandByIdWithTasksAndResults` — não acessa `PrismaService` direto.
- **ID9 (JWT/Guards):** o teste envia `Authorization: Bearer <token>` com JWT assinado pelo `JwtService`, autenticado pelo `JwtAuthGuard` global (`APP_GUARD`).
- **ID10 (Interceptors/Filters):** o `ForbiddenException` do serviço é capturado pelo `AllExceptionsFilter` global e retorna o envelope padrão `{ statusCode, message, error }`; o teste valida `statusCode 403` e `body.message` contendo `não tem permissão`.
- **ID7 (DTOs/ValidationPipe):** o `GerarPrDto` existe (ID vem do parâmetro de rota) e o `ValidationPipe` está global com `whitelist: true`.

Nenhum ponto de ID6–ID10 foi alterado neste diff e não há apontamento sobre eles.

### 4. Não tocar CA1–CA5 — MANTIDO, sem regressão

O diff toca apenas o novo arquivo de teste CA6. Nenhum arquivo dos testes CA1–CA5 (`demands.gerar-pr`, `demands.ca3-referencia-pr`, `demands.ca4-pr-ja-existe`, `demands.ca5-falha-repositorio`) foi modificado.

## Execução dos testes

Comando: `cd apps/api && npx vitest run --config ./vitest.config.e2e.ts demands.ca6-isolamento-outro-dev demands.gerar-pr demands.ca3-referencia-pr demands.ca4-pr-ja-existe demands.ca5-falha-repositorio`

Resultado: **5 test files passed, 6 tests passed, 4.73s** — CA6 passa e não há regressão em CA1–CA5.

## Conclusão

Todos os apontamentos da rodada 1 foram corrigidos. Não há apontamentos bloqueantes remanescentes. Como é a rodada 2 e não existe rodada 3, o veredito final é **APROVADO**.

---
O arquivo de parecer segue o formato exigido pelo `revisor-codigo.md` e pelo `utf-rules.md` (seção 7: gravado em `specs/<issue>-<slug>/reviews/tarefa-<NN>-<tipo>-r<rodada>.md`, sem edição).

---

### Resumo da decisão

| # | Apontamento r1 | Status na r2 | Veredito |
|---|---|---|---|
| 1 | Identificadores em português no teste | **CORRIGIDO** (todos em inglês) | APROVADO |
| 2 | Nome em inglês nos identificadores | **RESPEITADO** | APROVADO |
| 3 | Arquitetura ID6–ID10 | **MANTIDO**, sem violações | APROVADO |
| 4 | Não tocar CA1–CA5 | **MANTIDO**, sem regressão (6/6 testes passam) | APROVADO |

**Veredito final: APROVADO.** Não há rodada 3 conforme o método UTF-SDD (seção 2 do `utf-rules.md`).
