# Parecer de Código — Tarefa 6

**Veredito:** APONTAMENTOS

## Contexto do diff

O `git diff 808c97fa5b44b80c4aeeba90b529ce8dbc2c83b6` contém **apenas um arquivo novo**:

- `apps/api/test/demands.ca6-isolamento-outro-dev.e2e-spec.ts` (249 linhas, novo)

Não há alteração em `apps/api/src/modules/demands/demands.service.ts` — a verificação de dono já existe naquele arquivo (linhas 206-211), ou seja, foi implementada antes desta tarefa. O endpoint `@Post(':id/gerar-pr)` já existe no `demands.controller.ts` (linha 80) e o método de repositório `findDemandByIdWithTasksAndResults` já carrega `project`. A tarefa 6, como entregue, adiciona apenas o teste de integração CA6.

## Apontamentos (bloqueiam)

### 1. Identificadores em português no teste (viola "Nomes em inglês")

**Arquivo:** `apps/api/test/demands.ca6-isolamento-outro-dev.e2e-spec.ts`

O teste usa nomes de variáveis (identificadores) em português:
- `desenvolvedorDono` (linha ~133)
- `desenvolvedorOutro` (linha ~217)
- `githubAccountDono` (linha ~124)
- `accessTokenOutroDev` (linha ~232)

**Regra violada:** checklist da missão — "Nomes em inglês (identificadores)".

**Prejuízo concreto:** os testes CA1/CA2 existentes (`demands.gerar-pr.e2e-spec.ts`, `demands.ca3-referencia-pr.e2e-spec.ts`, etc.) usam identificadores em inglês (`developer`, `githubAccount`, `developerId`, `accessToken`). Introduzir português neste teste cria inconsistência na base de testes, dificultando leitura e manutenção por quem segue o padrão inglês estabelecido no projeto. Identificadores são código, não texto exposto ao usuário; mensagens ao usuário podem ficar em português (como já ocorre no `demands.service.ts`), mas nomes de variáveis devem ser em inglês.

## Sugestões (não bloqueiam)

### 2. Teste escrito após a implementação (princípio "teste primeiro" não seguido)

O plano da tarefa diz: "Teste primeiro: ... Falha antes da verificação de dono existir." Entretanto, a verificação de dono já está em `demands.service.ts:206-211` (fora deste diff). Como o serviço já impede o outro desenvolvedor, este teste passaria mesmo sem ter sido escrito primeiro. Não é um defeito de código, mas um desvio do fluxo TDD prescrito na tarefa. Em tarefas futuras, escreva o teste antes da implementação para que ele falhe (RED) antes da verificação existir.

### 3. O teste valida apenas 403, não 404

O plano menciona "espera 403/404". O teste só asserta 403 (`.expect(403)`). Isso está correto per CA6 ("impedida e informado de que não tem permissão" = 403 com mensagem de permissão), mas o teste não cobre a alternativa 404. Não é bloqueante porque CA6 especifica claramente a comunicação de falta de permissão, que corresponde a 403.

## Observações fora do escopo deste diff

- **Camadas (ID6), DTOs (ID7), Prisma via repositórios (ID8), JWT/isolamento (ID9), interceptors/filtros (ID10):** a produção já está conforme. O controller delega para o service, o service usa repositórios (não Prisma direto), o `GerarPrDto` existe (classe vazia, ID vem do parâmetro de rota), `ValidationPipe` está global no `AppModule` com `whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`, o `AllExceptionsFilter` passa `HttpException` através (então `ForbiddenException` produz `{ statusCode, message, error }`), o `TransformInterceptor` envolve sucesso em `{ data }`, e `JwtAuthGuard` está global via `APP_GUARD`. Nenhum desses pontos foi alterado neste diff e não há apontamento sobre eles.
- **`main.ts` não chama `bootstrap()` quando `VITEST === 'true'`:** os testes e2E constroem a aplicação via `Test.createTestingModule({ imports: [AppModule] })`, dependendo inteiramente dos provedores globais registrados no `AppModule` (`APP_PIPE`, `APP_FILTER`, `APP_INTERCEPTOR`, `APP_GUARD`). Isso já está correto e não é um problema do diff atual.
- **Não foram alterados testes CA1–CA5:** confirmado, o diff toca apenas o teste CA6.

---

O arquivo de parecer segue o formato exigido pelo `revisor-codigo.md` e pelo `utf-rules.md` (seção 7: gravado em `specs/<issue>-<slug>/reviews/tarefa-<NN>-<tipo>-r<rodada>.md`, sem edição).
