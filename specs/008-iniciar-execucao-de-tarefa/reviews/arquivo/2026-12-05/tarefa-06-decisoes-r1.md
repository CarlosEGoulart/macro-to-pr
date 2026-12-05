# Decisões — Tarefa 6, rodada 1

| # | Apontamento (resumo) | Parecer | Decisão | Justificativa |
|---|---|---|---|---|
| B1 | Violação de ID8: query direta no Prisma dentro do Service (`tx.executionAttempt.findFirst`) | código | aceito | O Service deve delegar consultas ao Repository, não acessar Prisma diretamente. |
| B2 | Violação de ID6/ID8: injeção direta de PrismaService no Service (`this.prisma.$transaction`) | código | aceito | O Service deve confiar apenas em repositórios; a orquestração transacional não deve expor o PrismaService ao Service. |
| B3 | Segredo hardcoded no repositório (ID17): `process.env.JWT_SECRET = 'test-secret-123456'` | código | aceito | Nenhum secret deve ser versionado, mesmo em arquivo de teste. |
| B4 | Teste acoplado a detalhe de implementação; ausência de endpoint HTTP para CA6 (`executionsService.finalizarComoFalha` chamado diretamente) | código | aceito | O teste deve exercer o comportamento via HTTP/Controller, não acoplar ao nome/assinatura do método de serviço. |
