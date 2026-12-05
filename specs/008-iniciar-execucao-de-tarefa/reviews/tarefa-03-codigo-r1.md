# Parede de Código — Tarefa 3, rodada 1

**Veredito:** APROVADO

## Apontamentos (bloqueiam)

Nenhum.

## Sugestões (não bloqueiam)

1. A assertiva `response.body.message).toContain('plano de tarefas não está aprovado')` acopla o teste ao texto exato da mensagem de erro do service. Se a mensagem for refatorada, o teste quebra. É aceitável para e2e, mas vale tratar essa string como parte do contrato esperável ou relaxar para verificar apenas `statusCode === 400` + ausência de `ExecutionAttempt`.

## Observações fora do escopo deste diff

- Nenhuma alteração em `executions.service.ts`: conforme o despacho, a regra CA2 já existia da Tarefa 2; o teste apenas cobre o cenário. Não é apontamento, é conformidade com o planejado.

Veredito: **APROVADO**.
