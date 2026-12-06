# Parecer de Conformidade — Tarefa 5

**Veredito:** APROVADO

## Critérios verificados

| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA5 — todas as Tarefas aprovadas, PR não pode ser criado por indisponibilidade/falta de acesso → nenhum trabalho aprovado perdido, estado de falha persistido na Demanda, retry possível após resolução | atendido | `apps/api/src/modules/demands/demands.service.ts`, `apps/api/src/modules/demands/demands.repository.ts`, `apps/api/test/demands.ca5-falha-repositorio.e2e-spec.ts` |

## Detalhe por ponto do CA5

- **Todas as Tarefas aprovadas (pré-condição):** o teste cria duas tarefas com `ExecutionResult` decision `Approved` e `status` `CompletedWithResult` antes de chamar o endpoint. (`apps/api/test/demands.ca5-falha-repositorio.e2e-spec.ts`, setup em `beforeAll`)
- **Falha por indisponibilidade/falta de acesso ao Repositório:** simulada via `process.env.MACRO2PR_FORCE_GITHUB_PR_FAILURE = 'true'`, que lança `Error('GitHub API indisponível: repositório sem acesso.')` dentro do `try` do serviço. (`apps/api/src/modules/demands/demands.service.ts`, bloco `try/catch`)
- **Nenhum trabalho aprovado perdido:** após a falha, o teste verifica que cada tarefa ainda possui um `executionAttempt` com `result.decision === Approved`. (`apps/api/test/demands.ca5-falha-repositorio.e2e-spec.ts`, passo 4)
- **Estado de falha persistido na Demanda:** o serviço chama `this.demandsRepository.updateDemandPrFailure(demandId, reason)`, que grava `prFailureReason` na entidade `Demand`. O teste confirma `prFailureReason` preenchido e contendo 'indisponível', com `githubPrNumber`/`githubPrUrl` ainda `null`. (`apps/api/src/modules/demands/demands.service.ts`; `apps/api/src/modules/demands/demands.repository.ts`, método `updateDemandPrFailure`; teste passo 3)
- **Retry após impedimento resolvido:** o teste remove a variável de ambiente, re-chama `POST /demandas/:id/gerar-pr`, recebe `201`, e confirma `prFailureReason` voltando a `null` com `githubPrNumber`/`githubPrUrl` persistidos. (`apps/api/src/modules/demands/demands.repository.ts`, `updateDemandPrReference` agora também seta `prFailureReason: null`; teste passo 6–7)

## Arquivos previstos vs. utilizados

| Arquivo previsto (plan.md) | Utilizado? | Observação |
| --- | --- | --- |
| `apps/api/src/modules/demands/demands.service.ts` | Sim | try/catch em torno da criação do PR; chama `updateDemandPrFailure` no erro |
| `apps/api/src/modules/demands/demands.repository.ts` | Sim | novo método `updateDemandPrFailure`; `updateDemandPrReference` limpa `prFailureReason` |
| DTOs | Sim | `demand-response.dto.ts` adiciona campo `prFailureReason` |

Arquivos adicionais (necessários, não escopo inflado):
- `apps/api/prisma/schema.prisma` + migração `20261206000001_add_pr_failure_reason_to_demand/migration.sql`: adicionam a coluna `prFailureReason` à entidade `Demand` existente, conforme decisão técnica #8 do plan.md ("estado de falha persistido na entidade Demanda existente").
- `apps/api/src/generated/prisma/*`: regeneração automática do cliente Prisma (adiciona apenas o campo `prFailureReason` aos tipos, sem lógica escrita à mão).
- `apps/api/test/demands.ca5-falha-repositorio.e2e-spec.ts`: teste exigido pelo requisito "teste primeiro" da tarefa.

## Não regressão (CA1–CA4) e CA6

- Nenhuma alteração na lógica de validação CA2 (tarefa sem resultado aprovado impede geração).
- Nenhuma alteração na idempotência CA4 (PR já existente não duplica).
- Nenhuma alteração no isolamento CA6 (dono da demanda).
- CA3: `updateDemandPrReference` continua persistindo `githubPrNumber`/`githubPrUrl`; agora também limpa `prFailureReason` no sucesso (consistente com o CA5).
- Teste de não regressão executado: `demands.gerar-pr`, `demands.ca3-referencia-pr`, `demands.ca4-pr-ja-existe`, `demands.ca5-falha-repositorio` — **4 arquivos, 5 testes, todos passaram**.

## Teste primeiro (RED)

O teste de CA5 é um arquivo novo (não existia no ponto de partida). Ele falharia antes do tratamento de erro existir: sem o `try/catch`, o erro da API do GitHub propagaria como 500 (não 400), `prFailureReason` não seria gravado e o `githubPrNumber`/`githubPrUrl` não seriam mantidos em `null`. Após a implementação, o teste passa. O requisito RED está satisfeito.

## Apontamentos

Nenhum. A implementação atende integralmente ao CA5, não toca CA1–CA4 nem CA6, respeita o "teste primeiro", utiliza os arquivos previstos (mais suportes de banco obrigatórios para o campo de estado de falha) e não introduz escopo inflado.
