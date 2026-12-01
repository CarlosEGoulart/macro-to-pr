# Parecer — Tarefa 4, rodada 1 — revisor-codigo

Veredito: APROVADO

Apontamentos (se houver): nenhum de bloqueio.

Sugestões (não entram na triagem):
- No spec `credits.service.spec.ts:56-57`, o `rejects.toThrow('Pacote de créditos inativo.')` faz match por substring contra a mensagem real `'Pacote de créditos inativo. Escolha um pacote ativo.'` (credits.service.ts:26). Funciona, mas seria mais assertivo usar a mensagem completa para não mascarar alterações acidentais no texto da exceção.

Observações: o diff modifica exatamente os 3 arquivos previstos no plano da Tarefa 4 (`credits.service.ts`, `credits.service.spec.ts`) mais o ajuste mínimo justificado no `credits.repository.ts`. Não há alteração fora do escopo.

Evidências por padrão checado:

- **ID6 / ID8 — Separação de camadas**: o Service injeta somente `CreditsRepository` no construtor (credits.service.ts:10) e não acessa `PrismaService` nem `prisma.*` diretamente; todas as chamadas vão via `this.creditsRepository.*` (credits.service.ts:14, 33, 47). O Repository é o único a tocar Prisma (credits.repository.ts:6, 18).
- **Repositório encapsula a query Prisma**: `findCreditOrderByDeveloperAndPackage` (credits.repository.ts:14-25) envolve `this.prisma.creditOrder.findFirst({ where: { developerId, packageId, status: 'AwaitingPayment' } })`.
- **ID7 — DTOs/ValidationPipe**: não se aplica (não há DTO novo); não há quebra do padrão.
- **Imports ESM com `.js`**: credits.service.ts:6 (`./credits.repository.js`), credits.repository.ts:2 (`../../prisma/prisma.service.js`), credits.service.spec.ts:2-3 (`.js`).
- **Exceções**: `BadRequestException` de `@nestjs/common` (credits.service.ts:4, 38), mensagem descritiva em português: `'Já existe um Pedido de créditos aguardando pagamento para este pacote.'` (credits.service.ts:39).
- **Padrão de teste**: mocks com `vi.fn()` (credits.service.spec.ts:5-7), injeção direta no construtor `new CreditsService(mockCreditsRepository)` (spec:20), `expect(...).rejects.toThrow(...)` (spec:80-81), verificação de chamadas dos mocks (spec:88-93) e de que `createCreditOrder` não é chamado no caso de bloqueio (spec:93).
- **Ajuste mínimo justificado**: o repository precisava de `findCreditOrderByDeveloperAndPackage` porque não existia consulta de duplicidade por `developerId + packageId + status`; sem esse dado o serviço não poderia aplicar a regra de borda (plan Tarefa 4).

Sem segredos hardcoded, sem lógica de negócio indevida, e o comportamento está coberto por teste de erro (pedido duplicado) e teste de sucesso (não duplicado).
