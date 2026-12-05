# Decisões — Tarefa 6, rodada 1

| # | Apontamento (resumo) | Parecer | Decisão | Justificativa |
| --- | --- | --- | --- | --- |
| 1 | Erro de tipo `Promise<unknown>` quebra `tsc --noEmit` (TS2571 ao acessar `data.id`, `data.taskId`, etc.) | código | aceito | O tipo `Promise<unknown>` impede a compilação TypeScript e faz o CI de typecheck (ID18) falhar. É necessário tipar corretamente o retorno do serviço para que o componente acesse as propriedades da resposta sem erro de tipo. |
| 2 | "Link" falso inacessível: `<a role="link" onClick={() => void 0}>` sem `href` | código | aceito | O elemento não é focável pela tecla Tab e o `role="link"` anuncia um link que não navega, violando os requisitos de acessibilidade (teclado e leitor de tela) da Tarefa 6. Deve ser substituído por um elemento acessível (botão ou `<a href>` válido). |
