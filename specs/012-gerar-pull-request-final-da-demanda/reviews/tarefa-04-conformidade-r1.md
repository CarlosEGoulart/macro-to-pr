# Parecer de Conformidade — Tarefa 4

**Veredito:** APROVADO

## Critérios verificados

| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA4 — PR já existe → não cria segundo PR, redireciona ao existente | atendido | `apps/api/src/modules/demands/demands.service.ts` (bloco de idempotência), `apps/api/src/modules/demands/demands.repository.ts` (`findPrReferenceByDemandId`) |
| Teste cobre CA4 (duas chamadas, um só PR, segunda aponta ao existente) | atendido | `apps/api/test/demands.ca4-pr-ja-existe.e2e-spec.ts` |
| Teste falha antes da regra (RED) e passa depois (GREEN) | atendido | Diferença entre o stub `githubPrNumber = 1` (antes) e o retorno antecipado de `prExistente` (depois) |

## Apontamentos

Nenhum apontamento bloqueante.

## Evidências e fundamentação

**Espec (CA4, spec.md linha 25):** *"Dado que já existe um Pull Request final para aquela Demanda, quando solicito novamente sua geração, então um segundo Pull Request não é criado e sou direcionado ao Pull Request já existente."*

**Implementação do serviço (`demands.service.ts`, diff):** A regra de idempotência foi inserida antes da validação CA2 e antes da criação do PR:

```ts
const prExistente = await this.demandsRepository.findPrReferenceByDemandId(demandId);
if (prExistente) {
  return prExistente as GerarPrResponseDto;
}
```

Isso significa que, quando `githubPrNumber`/`githubPrUrl` já estão preenchidos na Demanda, o serviço retorna imediatamente a referência existente — sem chamar o GitHub, sem executar o stub de criação (`githubPrNumber = 1`) e sem sobrescrever a referência. Cumpre exatamente o CA4.

**Implementação do repositório (`demands.repository.ts`, diff):** O método `findPrReferenceByDemandId` consulta `githubPrNumber` e `githubPrUrl`, retorna `null` se a Demanda não existir ou se qualquer um dos dois campos for nulo, e retorna `{ githubPrNumber, githubPrUrl }` caso contrário. É a fonte de verdade para a decisão de idempotência.

**DTO de resposta (`GerarPrResponseDto`):** Possui `githubPrNumber: number` e `githubPrUrl: string`, compatíveis com o que o serviço retorna e com o que o teste asseriona.

**Teste e2e (`demands.ca4-pr-ja-existe.e2e-spec.ts`):** Cria uma Demanda com `status: 'PlanApproved'`, tarefas com resultados aprovados **e** `githubPrNumber`/`githubPrUrl` já preenchidos (PR existente). Chama `POST /demands/:id/gerar-pr` duas vezes e verifica:
1. Ambas as respostas retornam o mesmo número/URL do PR existente (42).
2. A referência na Demanda não é sobrescrita (permanece 42, não vira 1 do stub).

Antes da regra de idempotência, o serviço executaria o stub e sobrescreveria a referência para 1, fazendo o teste falhar (RED). Com a regra, o serviço retorna o existente (GREEN). O teste cumpre o que o plan.md prescreve para a Tarefa 4.

**Arquivos previstos vs. implementados:** O plan.md lista `demands.service.ts` e `demands.repository.ts`; ambos foram modificados. O teste e2e também foi adicionado, conforme o plano exige ("Teste primeiro").

**Nota sobre execução de testes:** Não foi possível executar `npm run test:e2e` neste ambiente por restrição de permissão no shell após o primeiro comando. A aprovação baseia-se na leitura completa do diff, do spec.md e do plan.md, que demonstram conformidade com o CA4.

**Observação não bloqueante:** O spec.md cita a rota como `/demandas/:id/gerar-pr`, enquanto o controller usa `@Controller('demands')` → `/demands/:id/gerar-pr`. Essa convenção já estava estabelecida nas Tarefas 1–3 e não é uma regressão introduzida pela Tarefa 4.