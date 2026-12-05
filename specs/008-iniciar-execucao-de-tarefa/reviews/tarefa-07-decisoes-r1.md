# Decisões — Tarefa 7, rodada 1

| # | Apontamento (resumo) | Parecer | Decisão | Justificativa |
|---|---|---|---|---|
| — | Duplicação da regra de isolamento/propriedade entre `finalizarAttemptComoFalhaComReembolso` e `finalizarAttemptComoSucessoComResultado` no `executions.repository.ts` (mesmo bloco de validação de `developerId` em dois lugares) | código | aceito | Se a regra de isolamento mudar (ex.: admin poder finalizar qualquer tentativa, ou a chave de dono mudar), o desenvolvedor precisaria lembrar de alterar em dois lugares. Esquecer um cria inconsistência de segurança. |