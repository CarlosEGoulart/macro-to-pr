# Decisões — Tarefa 6, rodada 2

| # | Apontamento (resumo) | Parecer | Decisão | Justificativa |
|---|---|---|---|---|
| B5 | Duplicação da regra de negócio `CUSTO_EXECUCAO = 1` (service e repository) | código | aceito | A regra de negócio "uma execução consome 1 crédito fixo" deve ter um único local de verdade para evitar divergência entre validação de saldo e débito efetivo. |
