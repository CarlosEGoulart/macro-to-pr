# Parecer — Tarefa 3, rodada 1 — revisor-codigo

Veredito: APROVADO

Apontamentos (se houver):
- Nenhum bloqueador. O diff está dentro do escopo da Tarefa 3 e respeita todos os padrões de `docs/architecture.md` e do plano.

Evidências por item verificado:

- **Arquivos alterados dentro do escopo:** somente `apps/api/src/modules/credits/credits.service.ts` (modificado) e `apps/api/src/modules/credits/credits.service.spec.ts` (novo). Coincide exatamente com o previsto na plan.md para a Tarefa 3 (`credits.service.ts` + spec). Nenhum arquivo fora de escopo (diff de `git diff b6a2a68` sobre o working tree/index).

- **ID6 / ID8 — Separação de camadas e Repository encapsula Prisma:** o Service continua acessando dados exclusivamente via `this.creditsRepository` (`findCreditPackageById` e `createCreditOrder`). Não há import nem uso de `PrismaService`/`PrismaClient` em `credits.service.ts` (linhas 1–41). Acesso ao Prisma fica confinado a `credits.repository.js` (linhas 8–12 e 19–28).

- **Exceções no padrão do projeto:** `NotFoundException` e `BadRequestException` importadas de `@nestjs/common` (linhas 3–4 do service) e lançadas com mensagens descritivas em português: `'Pacote de créditos não encontrado.'` (linha 19) e `'Pacote de créditos inativo. Escolha um pacote ativo.'` (linha 26). Condizente com CA2 ("informado do motivo") e com o uso de `ForbiddenException`/`NotFoundException` visto em `demands.service.spec.ts`.

- **Teste segue o padrão do repo:** mocks com `vi.fn()` (linhas 2–3 do spec), objeto mock tipado com `as unknown as CreditsRepository` (idêntico ao padrão de `demands.service.spec.ts`), injeção direta no construtor `new CreditsService(mockCreditsRepository)` no `beforeEach` com `vi.clearAllMocks()`, e assertivas `expect(...).rejects.toThrow(NotFoundException)` / `expect(...).rejects.toThrow('Pacote de créditos não encontrado.')` (espelho do padrão de `demands.service.spec.ts`, linhas 77–94).

- **Imports com extensão `.js` (ESM):** `./credits.service.js` e `./credits.repository.js` no spec e no service, conforme exigido pelo projeto.

- **Sem segredos hardcoded, sem lógica de negócio indevida:** a única regra adicionada é a de CA2 (bloquear pacote inexistente → 404, pacote inativo → 400), exatamente o escopo da tarefa. Nenhum `CreditMovement` é criado na criação do pedido, preservando o saldo inalterado (CA3/CA5 por design).

Sugestões (não entram na triagem):
- O spec duplica a assertiva `rejects.toThrow` (classe e mensagem) no mesmo `it` — funciona, mas uma única assertiva com a mensagem bastaria; opcional, sem impacto na qualidade.
- Manter o cast `as unknown as CreditsRepository` já é consistente com o resto do repo (`demands.service.spec.ts` faz o mesmo), portanto sem mudança necessária.

Observações: Diff revisado somente-leitura, sem alteração de código. Testes ainda não executados neste parecer (escopo do revisor é leitura do diff contra a arquitetura).
