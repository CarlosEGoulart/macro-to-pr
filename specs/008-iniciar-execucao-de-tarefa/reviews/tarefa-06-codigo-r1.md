# Parecer de Código — Tarefa 6 (US06: débito de crédito ao iniciar + reembolso se falhar)

**Veredito: REPROVADO**

---

## Análise por convenção (contra `docs/architecture.md`)

| ID | Exigência | Veredito | Evidência |
|----|-----------|----------|-----------|
| **ID6** | Separação estrita de camadas: Controller → Service → Repository + Prisma. Nenhum Controller acessa Prisma diretamente. | REPROVADO | `executions.repository.ts:1-4` importa `NotFoundException` e `ForbiddenException` de `@nestjs/common`; `executions.repository.ts:251-254` lança `NotFoundException` e `executions.repository.ts:264-266` lança `ForbiddenException` dentro de `finalizarAttemptComoFalhaComReembolso`. A camada de dados (repository) depende de exceções HTTP do framework web. |
| **ID7** | DTOs + ValidationPipe global (`whitelist`, `forbidNonWhitelisted`, `transform`). | APROVADO (parcial) | `FinalizarFalhaDto` está devidamente decorado (`@ApiProperty`, `@IsString`, `@IsNotEmpty`) e aplicado via `@Body() dto: FinalizarFalhaDto`. Porém `main.ts` não registra `ValidationPipe` global (pré-existente, fora deste diff). |
| **ID8** | CRUD relacional com Prisma; transações atômicas com `prisma.$transaction`. | APROVADO | `iniciarExecucaoComDebito` e `finalizarAttemptComoFalhaComReembolso` envolvem suas operações em `this.prisma.$transaction(...)`. |
| **ID9** | JWT + Guards (`JwtAuthGuard`), identidade via token. | APROVADO | Endpoint `POST /tarefas/:id/finalizar-falha` protegido por `@UseGuards(JwtAuthGuard)`; identidade injetada via `@CurrentUser()`. |
| **ID10** | Interceptors + Exception Filters globais; resposta padronizada `{ data, meta?, timestamp, path }`. | REPROVADO | `executions.controller.ts:56-62` (`finalizarFalha`) retorna um **objeto literal direto** `{ id, taskId, status, startedAt, creditConsumed }` sem envelope. `main.ts` não registra `ResponseInterceptor`, então não há envelope de resposta em absoluto. O teste usa `(response.body.data ?? response.body)`, revelando incerteza sobre o contrato. |
| **ID17** | Secrets via ConfigModule + env; nenhum secret no repo. | APROVADO | `process.env.JWT_SECRET` foi removido (não consta mais no diff). O teste usa `JwtService` do NestJS (lê do `ConfigModule`), sem hardcode de segredo. |

---

## Critérios de reprove (violações encontradas)

Conforme o método do revisor, reprova-se por:

1. **Violação de camada declarada no `architecture.md`** — o Repository lança exceções HTTP do NestJS (`NotFoundException`, `ForbiddenException`), acoplando a camada de dados ao framework web.
2. **Resposta de API fora do formato global** — o Controller retorna objeto literal direto sem o envelope `{ data, meta?, timestamp, path }`, e não há `ResponseInterceptor` registrado para aplicá-lo.
3. **Teste acoplado a detalhe de implementação** — o fallback `response.body.data ?? response.body` depende de existir ou não o envelope de resposta, tornando o teste frágil a qualquer refatoração do contrato.

---

## Apontamentos bloqueantes (com evidência)

### B1 — Repository lança exceções HTTP do NestJS (viola ID6)
- **Evidência:** `apps/api/src/modules/executions/executions.repository.ts:1-4` importa `NotFoundException, ForbiddenException` de `@nestjs/common`; `executions.repository.ts:251-254` lança `NotFoundException` e `executions.repository.ts:264-266` lança `ForbiddenException` dentro do método `finalizarAttemptComoFalhaComReembolso`.
- **Prejuízo concreto:** A camada de dados fica acoplada ao framework web (NestJS). Qualquer reuso desse repository fora de um contexto HTTP (scripts, jobs, testes unitários isolados) exige importar `@nestjs/common`. A regra de negócio de "não encontrado" ou "proibido" deveria ser um erro de domínio (`Error` simples) lançado no repository e mapeado para exceção HTTP no Service (ou por Exception Filter), não no repository.

### B2 — Resposta fora do formato global / envelope ausente (viola ID10)
- **Evidência:** `apps/api/src/modules/executions/executions.controller.ts:56-62` — o método `finalizarFalha` declara retorno `Promise<ExecutionAttemptResponseDto>` mas retorna um objeto literal `{ id, taskId, status, startedAt, creditConsumed }`. Além disso, `apps/api/src/main.ts` não registra `ResponseInterceptor` (ID10), portanto não há quem transforme o corpo em `{ data, meta?, timestamp, path }`. A resposta HTTP é o objeto bruto.
- **Prejuízo concreto:** O cliente recebe um contrato não padronizado, diferente do especificado na arquitetura. O frontend e qualquer consumidor não podem confiar num envelope consistente (`data`, `timestamp`, `path`). Há ainda inconsistência interna: `executarTarefa` devolve o resultado do Service diretamente (modelo Prisma), enquanto `finalizarFalha` monta um objeto literal no Controller.

### B3 — Teste acoplado a detalhe de implementação (viola ID10 + regra do revisor)
- **Evidência:** `apps/api/test/executions.e2e-spec.ts` — duas ocorrências de `(response.body.data ?? response.body)` (para `executarResponse` e `falharBody`). O `??` indica que o teste não sabe se o envelope de resposta existe: aceita tanto o corpo envelopado quanto o cru.
- **Prejuízo concreto:** O teste é frágil: se um dia o `ResponseInterceptor` for registrado globalmente, o teste silenciosamente passa a ler `response.body.data` sem que o contrato seja explicitamente afirmado. O teste deveria afirmar um único contrato de resposta estável.

---

## Sugestões não bloqueantes (não impedem aprovação por si só, mas melhoram sustentabilidade)

- **DTO de resposta para falha incompleto:** `ExecutionAttemptResponseDto` não contempla `creditRefunded`, `failureReason` e `finishedAt`, campos relevantes para o desfecho "finalizado como falha com reembolso". Considere estender esse DTO ou criar um DTO específico (`FinalizarFalhaResponseDto`) para que o retorno do Controller seja tipificado e completo.
- **Padronizar o retorno do Controller:** em vez de montar o objeto literal no Controller, delegue a montagem do DTO ao Service (ou retorne a entidade e deixe o interceptor/DTO transformar), alinhando `finalizarFalha` ao padrão de `executarTarefa`.
- **Mapear erros de domínio no Service:** lance `Error`/`DomainException` simples no repository (`throw new Error('tentativa não encontrada')`) e converta para `NotFoundException`/`ForbiddenException` no Service, restaurando a separação ID6.
- **Registrar infraestrutura global em `main.ts`:** `ValidationPipe` (ID7), `ResponseInterceptor` e `AllExceptionsFilter` (ID10) ainda não estão registrados globalmente. É pré-existente (fora deste diff), mas necessário para que o formato padrão `{ data, meta?, timestamp, path }` funcione de fato.

---

## Conclusão

O diff entrega o fluxo transacional de débito e reembolso (ID8 bem aplicado), proteção JWT (ID9) e remove o segredo hardcoded (ID17), mas comete três violações de arquitetura listadas como critérios de reprove: Repository lançando exceções HTTP do NestJS (ID6), resposta fora do envelope global (ID10) e teste acoplado à presença/ausência do envelope. 

**Veredito final: REPROVADO.** Os apontamentos B1, B2 e B3 devem ser sanados pelo implementador (sob triagem do usuário) antes de qualquer novo ciclo de revisão. Nenhuma alteração de código foi feita por este parecer (somente leitura).
