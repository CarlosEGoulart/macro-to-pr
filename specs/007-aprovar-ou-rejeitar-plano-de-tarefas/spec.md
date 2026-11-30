---
issue: 7
status: aprovada   # rascunho | aprovada
---

# US05 — Aprovar ou rejeitar Plano de Tarefas

## O problema

O Desenvolvedor já consegue gerar um Plano de Tarefas a partir de uma Demanda (US04, entregue), mas não tem como autorizar ou recusar esse plano antes que as Tarefas comecem a ser executadas. Sem um ponto de decisão explícito, o plano gerado fica sem status claro e não há mecanismo para o Desenvolvedor controlar se o trabalho planejado deve ou não seguir para execução.

## A história

**Como** Desenvolvedor, **eu quero** aprovar ou rejeitar um Plano de Tarefas gerado para minha Demanda, **para que** eu decida se o trabalho planejado pode seguir para execução.

<!-- O mesmo texto da story no `docs/prd.md`. Se divergir, o PRD é quem manda. -->

## Critérios de aceite

- [ ] **CA1 — Dado** que existe um Plano de Tarefas gerado para uma Demanda minha, **quando** aprovo o plano, **então** ele passa a estar autorizado para execução e suas Tarefas ficam aptas a seguir para o fluxo de execução.
- [ ] **CA2 — Dado** que existe um Plano de Tarefas gerado para uma Demanda minha, **quando** o rejeito e informo o motivo da rejeição, **então** o plano é rejeitado e nenhuma de suas Tarefas pode ser executada.
- [ ] **CA3 — Dado** que aprovo um Plano de Tarefas, **quando** a aprovação é concluída, **então** nenhuma Tarefa é iniciada automaticamente apenas por causa dessa aprovação.
- [ ] **CA4 — Dado** que tento aprovar ou rejeitar um Plano de Tarefas pertencente à Demanda de outro Desenvolvedor, **quando** realizo a ação, **então** ela é impedida e sou informado de que não tenho permissão.

## Fora de escopo

- Iniciar execução de Tarefa (US06) — iniciar tentativa, consumir crédito, produzir resultado.
- Revisão de resultado de execução (US07/US08) — aprovar/rejeitar resultado de uma tentativa.
- Geração de Pull Request final (US09/US10).
- Edição manual de Tarefas após a geração do plano (tema de issue futura).
- Regeneração de Plano após rejeição com alteração na Demanda (US04 cobrirá nova geração).

## Abandono no meio

O Desenvolvedor pode fechar a aba ou perder a conexão durante a ação de aprovar ou rejeitar o Plano. Como a ação é síncrona no backend (atualização de status no banco), se a resposta não chegar ao front, o Desenvolvedor pode tentar novamente ao retornar à tela de Detalhe da Demanda. O estado do Plano no banco reflete a última operação concluída.

## Assume que

| Premissa | Issue que fecha |
|----------|-----------------|
| O Desenvolvedor já está autenticado com JWT (token válido em `localStorage`). | Issue #3 (US01 — Acessar o Macro2PR com conta GitHub) |
| O Desenvolvedor já criou ao menos um Projeto associado a um Repositório. | Issue #4 (US02 — Criar Projeto) |
| A Demanda já existe e pertence ao Desenvolvedor autenticado. | Issue #5 (US03 — Criar Demanda) |
| O Plano de Tarefas já foi gerado para a Demanda e está em status `Generated`. | Issue #6 (US04 — Gerar Plano de Tarefas) |

## Depende de

Issue #6 (US04 — Gerar Plano de Tarefas) — o Desenvolvedor precisa ter um Plano de Tarefas gerado para aprovar ou rejeitar.

Issue #3 (US01 — Acessar o Macro2PR com conta GitHub) — o Desenvolvedor precisa estar autenticado para que a aprovação/rejeição seja atribuída a ele e para que o `TaskPlan` seja vinculado à `Demand` de um Projeto do qual ele é dono.

## Decisões de design (UI/UX)

A interface segue o `docs/design-tokens.md` e o protótipo do Figma (tela 3 — Detalhe da Demanda, aba "Plano", node-id `80:467`). A paleta segue o modo **claro** do design tokens:

| Token | Valor (claro) | Uso |
|---|---|---|
| `primaria` | `#6164F1` | botão "Aprovar Plano" |
| `perigo` | `#DC2626` | botão "Rejeitar Plano" (texto e borda) |
| `texto` | `#111827` | títulos, corpo principal |
| `texto-suave` | `#6B7280` | legendas, texto secundário |

### Componentes da aba Plano (reprodução fiel do Figma node 80:467)

- **Botão "Aprovar Plano"**: fundo `#6164F1`, texto branco, `h-44px`, `px-16px`, `rounded-8px`. Disponível quando o Plano está em status `Generated`.
- **Botão "Rejeitar Plano"**: fundo branco, borda `1px solid #dc2626`, texto `#dc2626`, `h-44px`, `px-16px`, `rounded-8px`. Disponível quando o Plano está em status `Generated`. Ao clicar, deve solicitar o motivo da rejeição (campo de texto obrigatório, RN02).

### Telas relacionadas (já existentes, reutilizadas)

- Tela de Detalhe da Demanda (`/demands/:id`): já implementada em `apps/web/src/features/demands/DemandDetail.tsx` com Header, Sidebar, tabs Plano/Tarefas/Pull Request. A aba "Plano" já está ativada (Issue #6).

### Fontes

| Token | Família · tamanho · peso |
|---|---|
| `display` | Inter · 32px · 700 |
| `heading` | Inter · 24px · 600 |
| `subheading` | Inter · 18px · 600 |
| `body` | Inter · 16px · 400 |
| `caption` | Inter · 14px · 400 |
| `small` | Inter · 12px · 400 |

### Estados de botão (design tokens)

| Estado | Light |
|---|---|
| normal | fundo `#6164F1`, texto `#FFFFFF` (aprovar) / fundo branco, borda `#DC2626`, texto `#DC2626` (rejeitar) |
| hover | fundo `#4F46E5` (aprovar) |
| desabilitado | fundo `#C7D2FE`, texto `#9CA3AF` |

## Dúvidas em aberto

| # | Dúvida | Quem responde |
|---|--------|---------------|
| 1 | Quando o Desenvolvedor rejeita um Plano, a Demanda volta para `AwaitingNewPlan`. Nesse estado, o Desenvolvedor pode editar a Demanda e gerar um novo Plano. O gerar novo plano reutiliza as mesmas Tarefas ou cria novas? | Usuário |
| 2 | O botão "Rejeitar Plano" deve abrir um modal com campo de texto obrigatório para o motivo, ou o motivo é informado em tela separada? | Usuário |
| 3 | Um plano já `Approved` pode ser rejeitado posteriormente? Ou apenas planos em `Generated`? | Usuário |

---

### Notas de implementação (para o `plan.md`)

**Endpoints novos (backend, protegidos por `JwtAuthGuard`):**
- `PATCH /plans/:id/approve` — aprova o plano (status `Approved`), muda `Demand` para `PlanApproved` e as Tarefas para `Eligible`. (Cabe à US05, mas a entidade e o endpoint são criados aqui para completar o contrato.)
- `PATCH /plans/:id/reject` — rejeita o plano (status `Rejected` com `rejectionReason`), muda `Demand` para `AwaitingNewPlan` para permitir nova geração de plano. O plano rejeitado permanece no histórico e não é sobrescrito (RN03).

**Frontend:**
- `apiService.ts`: adicionar `approvePlan(planId)`, `rejectPlan(planId, rejectionReason)`.
- `DemandDetail.tsx`: ativar os botões "Aprovar Plano" e "Rejeitar Plano" na aba Plano quando o status do Plano for `Generated`. O botão "Rejeitar Plano" deve solicitar o motivo da rejeição antes de enviar.

**Regras de negócio (RN):**
- RN02: Motivo da rejeição de Plano de Tarefas é obrigatório (400 se ausente).
- RN03: Após rejeitar um Plano de Tarefas, o Desenvolvedor pode alterar a Demanda e/ou solicitar a geração de um novo Plano de Tarefas. O plano rejeitado permanece registrado no histórico e não é sobrescrito.