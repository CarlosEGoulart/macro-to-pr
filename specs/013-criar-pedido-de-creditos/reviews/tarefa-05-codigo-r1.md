# Parecer — Tarefa 5, rodada 1 — revisor-codigo

Veredito: APROVADO

Apontamentos (se houver):
- Nenhum apontamento bloqueante.

Sugestões (não entram na triagem, mas relate se houver):
- CA4 prevê que o desenvolvedor seja "informado de que não tem permissão" (implícito 403), mas a implementação retorna 404 com mensagem que cobre ambos os casos ("Pedido de créditos não encontrado ou você não tem permissão para acessá-lo."). É uma escolha de segurança válida — evita vazar a existência de pedidos de outro desenvolvedor (enumeração) —, mas diverge do status 403 implícito no critério de aceite. Cabe ao revisor de conformidade confirmar se está aceito; do ponto de vista de qualidade de código, o isolamento está correto.

Observações:
- O diff toca apenas os arquivos previstos pela tarefa: `credits.controller.ts`, `credits.service.ts`, `credits.repository.ts` (ajuste mínimo), `credits.service.spec.ts` e `credits.e2e-spec.ts`. Nada fora do escopo.
- Camadas respeitadas (ID6/ID8): o Service não acessa Prisma diretamente — chama `this.creditsRepository.findCreditOrderById(...)`; o Repository encapsula a query `prisma.creditOrder.findUnique({ where: { id, developerId } })`. Controller apenas delega ao Service.
- Autenticação (ID9): `@UseGuards(JwtAuthGuard)` e `@ApiBearerAuth()` aplicados em nível de classe no Controller, portanto valem para o novo `GET :id`. `developerId` obtido exclusivamente via `@CurrentUser()`, nunca de `@Body()` (ID7 não se aplica: nenhum DTO novo nesta tarefa).
- Imports usam extensão `.js` (ESM) em todos os arquivos tocados (credits.controller.ts, credits.service.ts, credits.repository.ts).
- Mensagem de exceção em português e descritiva: `NotFoundException('Pedido de créditos não encontrado ou você não tem permissão para acessá-lo.')`.
- Testes seguem o padrão do repo: mocks com `vi.fn()`, `expect(...).rejects.toThrow(NotFoundException)` e `expect(...).rejects.toThrow('...')` na spec de unidade; e2e chama o endpoint e espera 404.
- Nenhum segredo hardcoded, nenhuma lógica de negócio indevida, nenhum tratamento de erro que engole falha silenciosamente.
- Todos os testes da API passam: 35 testes, 9 arquivos (suite executada com `npm run test --workspace=api`).

Não editei nenhum arquivo nem comitei; este parecer é somente-leitura.
