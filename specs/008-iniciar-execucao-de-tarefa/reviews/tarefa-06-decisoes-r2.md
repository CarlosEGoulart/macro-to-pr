# Decisões — Tarefa 6 (reexecução), rodada 2

| # | Apontamento (resumo) | Parecer | Decisão | Justificativa |
|---|---|---|---|---|
| B1 | Violação de camada ID6: Repository lança exceções HTTP do NestJS (`NotFoundException`, `ForbiddenException`) | código | aceito | O repository não deve importar exceções da camada web; exceções de negócio devem ser tratadas no Service. |
| B2 | Resposta fora do envelope padronizado global (ID10): `finalizarFalha` retorna objeto literal sem `{ data, meta?, timestamp, path }` | código | aceito | O endpoint deve confiar no ResponseInterceptor global; o cliente precisa de um contrato de resposta estável. |
| B3 | Teste acoplado a detalhe de implementação do envelope (ID10): uso de `response.body.data ?? response.body` | código | aceito | O teste deve afirmar um único contrato de resposta estável, não um fallback que depende da presença/ausência do envelope. |
