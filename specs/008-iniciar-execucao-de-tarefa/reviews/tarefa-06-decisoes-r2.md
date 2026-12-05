# Decisões — Tarefa 6 (reexecução), rodada 2

| # | Apontamento (resumo) | Parecer | Decisão | Justificativa |
|---|---|---|---|---|
| B6 | Violação de camada ID6: Repository lança exceções HTTP do NestJS (`NotFoundException`, `ForbiddenException`) | código | aceito | O repository não deve importar exceções da camada web; exceções de negócio devem ser tratadas no Service. |
| B7 | Resposta fora do envelope padronizado global (ID10): `finalizarFalha` retorna objeto literal sem `{ data, meta?, timestamp, path }` | código | aceito | O endpoint deve confiar no ResponseInterceptor global; o cliente precisa de um contrato de resposta estável. |
