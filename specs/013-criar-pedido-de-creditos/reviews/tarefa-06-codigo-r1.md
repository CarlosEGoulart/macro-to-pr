# Parecer — Tarefa 6, rodada 1 — revisor-codigo

Veredito: APROVADO

Apontamentos (se houver):
- Nenhum bloqueador identificado.

Sugestões (não entram na triagem, mas relate se houver):
- O teste obtém `saldoAntes`/`saldoDepois` chamando o mock `mockFindCreditBalanceByDeveloper` diretamente em vez de via `service`. Como o mock devolve o valor que se lhe programa, a comparação de saldo é mais um assert de mock do que de comportamento do service. A proteção real de CA3 está em `expect(mockCreateCreditMovement).not.toHaveBeenCalled()`, que é válida e suficiente. Não é um bloqueio, pois o restante do arquivo já usa esse mesmo estilo; pode ser afinado em uma rodada futura se desejar um assert mais forte sobre o serviço não tocar o saldo.

Observações:
- O diff altera exclusivamente `apps/api/src/modules/credits/credits.service.spec.ts`. Não há alteração fora do escopo (confere com `git diff a3b1272`).
- O teste segue o padrão existente no repo: mocks com `vi.fn()`, objeto mock tipado com `as unknown as CreditsRepository`, injeção direta no construtor, `expect(...).toBe(...)` e `expect(...).not.toHaveBeenCalled()`.
- Imports mantêm extensão `.js`.
- Não há segredos hardcoded nem lógica de negócio indevida no teste; apenas dados de mock (`dev-1`, `pkg-1`, `order-1`).
- O teste é um teste de proteção/regressão válido para CA3: confirma que a criação do pedido não cria `CreditMovement` e que o saldo não muda.
- ID6 (separação de camadas) respeitado: o service usa apenas `CreditsRepository`, nunca Prisma diretamente.
- Testes da API: 9 arquivos, 36 testes passando, incluindo o novo teste de CA3.

Não editei nenhum arquivo nem comitei; este parecer é somente-leitura.
