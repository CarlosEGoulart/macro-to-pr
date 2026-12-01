# Parecer — Tarefa 4, rodada 1 — revisor-conformidade

Veredito: APROVADO

Apontamentos (se houver):
- Nenhum.

Observações:
- O diff altera exatamente os três arquivos previstos para a Tarefa 4 (`credits.repository.ts` ajuste mínimo, `credits.service.ts`, `credits.service.spec.ts`) e nada mais — sem controller, module, DTOs, migration, schema, app.module ou teste e2e.
- O serviço verifica `findCreditOrderByDeveloperAndPackage(developerId, packageId)` com status `AwaitingPayment` ANTES de chamar `createCreditOrder` (`apps/api/src/modules/credits/credits.service.ts`).
- Quando já existe pedido pendente, `createCreditOrder` não é chamado e é lançada `BadRequestException` com mensagem descritiva: "Já existe um Pedido de créditos aguardando pagamento para este pacote."
- O teste unitário cobre o caso de pedido duplicado (espera `BadRequestException` com a mensagem), o caminho feliz (cria normalmente com `findCreditOrderByDeveloperAndPackage` retornando `null` e `createCreditOrder` chamado), e afirma `mockCreateCreditOrder.not.toHaveBeenCalled()` no caso de duplicidade.
- Os testes da API passam: 33 passed, 9 test files (comando `npm run test --workspace=api`), confirmando a transição RED → GREEN.
- Termos consistentes com o glossário de `docs/architecture.md` (`CreditOrder`, status `AwaitingPayment`, "Pedido de créditos").
