# Parecer de Código — Tarefa 2

**Veredito:** APROVADO

## Apontamentos (bloqueiam)

Nenhum. O diff respeita todos os itens do `docs/architecture.md` verificados nesta revisão (ID6, ID7, ID8, ID9, ID10, ID14).

Evidence por item:
- **ID6** — Separação de camadas: a nova regra de negócio (CA2) fica exclusivamente no Service (`apps/api/src/modules/demands/demands.service.ts:218-235`). O Controller não foi alterado (`demands.controller.ts:73-87` continua delegando `this.demandsService.gerarPullRequestFinal(id, developerId)`). Nenhum acesso direto a Prisma no Controller.
- **ID7** — DTOs/ValidationPipe: não há novo DTO. O erro 400 é disparado por `BadRequestException` (`demands.service.ts:230`) e fica a cargo do `AllExceptionsFilter` global, conforme o padrão.
- **ID8** — Prisma via repositórios: o Service não importa `PrismaService` (imports nas linhas 1-20 do service). Toda leitura usa `this.demandsRepository.findDemandByIdWithTasksAndResults` (`demands.service.ts:201`); o loop sobre `demand.tasks`/`task.executionAttempts` consome relações já carregadas pelo repositório, sem novas consultas Prisma no Service.
- **ID9** — Autenticação: sem alterações; a rota já está protegida por `JwtAuthGuard` + `@CurrentUser` desde a Tarefa 1.
- **ID10** — Filtros globais: `BadRequestException` lançado no Service é exceção padrão do NestJS, capturada e padronizada pelo `AllExceptionsFilter`.
- **ID14** — Swagger: nenhuma anotação de resposta 400 foi adicionada, o que não é obrigatório para provar o CA2 conforme o despacho.

## Sugestões (não bloqueiam)

Nenhuma promovida a apontamento. O único detalhe menor observado é o ramo defensivo em `demands.service.ts:244-249`, que lança `BadRequestException` com uma string simples (formato diferente do objeto `{ message, tarefasImpedidoras }` do CA2). Como o próprio código marca esse ramo como "não alcançável" após a validação CA2, não configura violação de arquitetura; é uma escolha de implementação que o usuário pode avaliar se quiser padronizar.

## Observações fora do escopo deste diff

- Nenhuma problema pré-existente relevante foi tocado por este diff. O arquivo de teste usa `PrismaService` diretamente para setup/teardown, o que é prática padrão em specs e2e e não incumbe a regra ID8 (que rege código de produção, Service/Controller).

O parecer está pronto para gravação em `specs/012-gerar-pull-request-final-da-demanda/reviews/`, sem edição de arquivos de código.
