# Parecer de Conformidade — Tarefa 3

**Veredito:** APROVADO

## Critérios verificados

| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA3 — PR criado com sucesso → ao consultar a Demanda (`GET /demandas/:id`) a referência (número/URL) está acessível | atendido | `apps/api/src/modules/demands/demands.service.ts:262-267` (persiste via `updateDemandPrReference`); `demands.repository.ts:220-232` (UPDATE de `githubPrNumber`/`githubPrUrl` na `Demand`); `prisma/schema.prisma:83-84` (colunas `Int?`/`String?`); migração `20261206000000_add_pr_reference_to_demand/migration.sql:1`; `dto/demand-response.dto.ts:68-114` (DTO expõe os campos opcionais/nuláveis); `demands.controller.ts:38-47` (`GET :id` retorna `DemandResponseDto`); `test/demands.ca3-referencia-pr.e2e-spec.ts:248-282` (cria o PR, depois `GET` e asserção de igualdade da referência) |

## Apontamentos

Nenhum. A referência do PR é de fato persistida na entidade `Demanda` (`githubPrNumber` / `githubPrUrl`) no momento da criação bem-sucedida e é retornada pela consulta `GET /demandas/:id`, exatamente como exige o CA3. O teste dedicado cobre o critério (cria PR → consulta a Demanda → verifica presença e igualdade da referência) e falharia (RED) sem o campo, conforme previsto no plano.

Nota de ambiente: não foi possível rodar `git diff` nem a suíte de testes neste sandbox (SHA base não localizado no clone e comando shell sem permissão); o veredito foi fundamentado por leitura estática dos arquivos de implementação e de teste.