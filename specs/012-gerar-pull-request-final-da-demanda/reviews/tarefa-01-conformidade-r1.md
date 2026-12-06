# Parecer de Conformidade — Tarefa 1

**Veredito: APROVADO**

## Critérios verificados

| Critério (da spec / missão) | Situação | Onde |
| --- | --- | --- |
| Endpoint `POST /demandas/:id/gerar-pr` existe (equivalente `/demands/:id/gerar-pr` no codebase) | atendido | `apps/api/src/modules/demands/demands.controller.ts:73` (`@Post(':id/gerar-pr')` sobre `@Controller('demands')`) |
| Endpoint protegido por autenticação JWT | atendido | `demands.controller.ts:22-23` (`@ApiBearerAuth()` + `@UseGuards(JwtAuthGuard)` a nível de classe) |
| Validação: TODAS as Tarefas do Plano aprovado possuem Resultado de execução aprovado | atendido | `apps/api/src/modules/demands/demands.service.ts` — `gerarPullRequestFinal()` itera `demand.tasks`, localiza a última tentativa com `decision === Approved` e lança `BadRequestException` quando falta |
| PR criado no Repositório associado com referência persistida na Demanda | atendido | `demands.service.ts` (stub do GitHub, `TODO #12`), `demands.repository.ts:updateDemandPrReference`, `schema.prisma` + migration `githubPrNumber`/`githubPrUrl` |
| Teste de integração cobre o cenário feliz do CA1 (token válido, todas tarefas aprovadas, 201, PR criado) | atendido | `apps/api/test/demands.gerar-pr.e2e-spec.ts` (`describe ... (CA1)`, `it 'deve criar o Pull Request e retornar 201 ...'`) |
| Sem antecipação indevida de CA2–CA6 | atendido | Isolamento do dono sancionado pelo plano (decisão técnica #1); campos de referência e stub do GitHub declarados (item 5 da missão); CA2 (lista de impedidoras), CA4 (idempotência) e CA5 (estado de falha) não estão implementados nesta tarefa |

## Apontamentos

Nenhum.

## Observações (não bloqueantes)

1. A criação real do PR no GitHub é um **stub declarado** (`demands.service.ts`, comentário `TODO #12`: "substituir por chamada real à API do GitHub"; `githubPrNumber = 1` hardcoded). Conforme o item 5 da missão, o stub do GitHub e os campos de referência na `Demand` estão declarados pelo implementador e **não violam o CA1**. Como consequência, o conteúdo do diff agregado não é transportado neste ponto; o serviço apenas o compila (`_diffAgregado`) sem usá-lo até a substituição do stub.
2. O teste e2e não asserta o conteúdo do diff agregado no PR (verifica `githubPrNumber`, `githubPrUrl` e persistência na `Demand`), exatamente porque a chamada ao GitHub é um stub. Isso é coerente com o escopo da Tarefa 1 sob o item 5 da missão.
3. **Limitação de ambiente:** não foi possível executar `npx vitest run --config ./vitest.config.e2e.ts test/demands.gerar-pr.e2e-spec.ts` (o shell foi negado nas tentativas após o `git diff`). Portanto não há confirmação empírica de GREEN neste parecer; o veredito baseia-se na inspeção do diff contra o CA1. O teste está escrito e cobre o cenário feliz do critério.

Não há apontamentos bloqueantes; a tarefa atende ao CA1 transcrito do `spec.md` (linha 22).
