# Parecer — Tarefa 2, rodada 1 — revisor-conformidade

Veredito: APROVADO

Apontamentos (se houver):
- Nenhum apontamento bloqueante.

Observações:
- O endpoint `POST /credit-orders` existe no `CreditsController`, protegido por `@ApiBearerAuth()` + `@UseGuards(JwtAuthGuard)` (além de `JwtAuthGuard` já ser `APP_GUARD` global — redundância, não defeito). Evidência: `apps/api/src/modules/credits/credits.controller.ts`.
- O `developerId` vem de `@CurrentUser()` (decorador que lê `request.user.userId` populado pelo `JwtStrategy` a partir do JWT), nunca do corpo da requisição. O controller repassa esse `developerId` ao serviço. Evidência: `credits.controller.ts` + `apps/api/src/common/decorators/current-user.decorator.ts`.
- O DTO `CreateCreditOrderDto` declara `packageId` com `@IsUUID()` e `@IsNotEmpty()`. Evidência: `apps/api/src/modules/credits/dto/create-credit-order.dto.ts`.
- O serviço busca o `CreditPackage` pelo `packageId` (`findCreditPackageById`) e cria o `CreditOrder` copiando `creditsAmount` e `priceCents` do pacote (foto do preço). Lança `NotFoundException` se o pacote não existir. Evidência: `apps/api/src/modules/credits/credits.service.ts`.
- O status do pedido criado é `AwaitingPayment` (default `@default(AwaitingPayment)` no schema; nenhum outro status é informado na criação). Evidência: `apps/api/prisma/schema.prisma:180-191` (linha 186).
- Não há criação de `CreditMovement` na criação do pedido (saldo inalterado — CA3/CA1); nem existe modelo `CreditMovement` no schema. O serviço só chama `createCreditOrder`.
- O endpoint retorna 201 (`@HttpCode(HttpStatus.CREATED)`) tipado por `CreditOrderResponseDto`. A resposta é envolvida pelo `TransformInterceptor` em `{ data }`, que o teste já contempla (`response.body.data ?? response.body`).
- O módulo `CreditsModule` foi importado e registrado no `AppModule`. Evidência: `apps/api/src/app.module.ts:29` e `:44`.
- O diff altera apenas arquivos previstos: `credits.module.ts`, `credits.controller.ts`, `credits.service.ts`, `credits.repository.ts`, `dto/create-credit-order.dto.ts`, `dto/credit-order.response.dto.ts`, `test/credits.e2e-spec.ts` e `app.module.ts` (registro), além de artefatos gerados do Prisma (client/models/enums) decorrentes do schema já existente de Tarefa 1. Não há alteração de seed, webhook nem frontend. Evidência: `git diff 38e8439 --stat`.
- O teste de integração (`apps/api/test/credits.e2e-spec.ts`) cobre POST válido → 201, status `AwaitingPayment`, `creditsAmount`/`priceCents` iguais ao pacote (100/4990), nenhum `CreditMovement`/`paidAt` nulo, pedido associado ao desenvolvedor autenticado, e 401 sem token. Não foi possível executá-lo neste ambiente (shell/banco de dados indisponíveis), portanto o "verde" não foi confirmado por execução, apenas por revisão estática das asserções, que cobrem integralmente CA1 e CA5.

Não houve edição de código, commit ou correção. Parecer somente-leitura.
