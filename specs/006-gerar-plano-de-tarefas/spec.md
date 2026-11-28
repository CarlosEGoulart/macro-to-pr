---
issue: 6
status: aprovada   # rascunho | aprovada
---

# US04 — Gerar Plano de Tarefas

## O problema

O Desenvolvedor já consegue criar um Projeto associado a um Repositório (US02, entregue) e criar uma Demanda dentro desse Projeto (US03, entregue), mas não tem como decompor essa Demanda em Tarefas menores e organizadas antes da execução. Sem um Plano de Tarefas, não há como representar dependências entre Tarefas, não há ponto de revisão para o Desenvolvedor autorizar a execução e o fluxo principal da plataforma (Plano → Tarefa → Revisão → Pull Request) fica parado na Demanda.

## A história

**Como** Desenvolvedor, **eu quero** gerar um Plano de Tarefas a partir de uma Demanda minha, **para que** o trabalho necessário seja decomposto em unidades menores e organizadas antes da execução.

<!-- O mesmo texto da story no `docs/prd.md`. Se divergir, o PRD é quem manda. -->

## Critérios de aceite

- [ ] **CA1 — Dado** que possuo uma Demanda associada a um Projeto e com seus dados obrigatórios preenchidos, **quando** solicito a geração do Plano de Tarefas, **então** é produzido um plano associado à Demanda contendo uma ou mais Tarefas que representam partes do trabalho necessário, a Demanda passa a aguardar a aprovação do plano e eu sou informado de que o plano foi gerado.
- [ ] **CA2 — Dado** que as Tarefas possuem dependências entre si, **quando** o plano é gerado, **então** essas dependências ficam representadas no Plano de Tarefas (ex.: "Tarefa 02 depende de: Tarefa 01") e são verificáveis antes da execução.
- [ ] **CA3 — Dado** que as informações disponíveis na Demanda e no Projeto não permitem elaborar um plano executável, **quando** solicito sua geração, **então** nenhuma execução é iniciada e sou informado de que são necessárias informações adicionais.
- [ ] **CA4 — Dado** que o Plano de Tarefas foi gerado, **quando** a geração termina, **então** ele fica disponível para minha revisão antes que qualquer Tarefa seja executada (as Tarefas ficam com status `Pending`, não `Executing`), e eu consigo aprovar ou rejeitar o plano.

## Fora de escopo

- Execução de Tarefas (US06) — iniciar tentativa, consumir crédito, produzir resultado.
- Revisão de resultado de execução (US07/US08) — aprovar/rejeitar resultado de uma tentativa.
- Geração de Pull Request final (US09/US10).
- Salvamento de rascunho do Plano ao fechar a aba (deixa para issue futura).
- Tela separada de listagem de planos (o plano é acessado dentro da tela de Detalhe da Demanda, aba "Plano").
- Edição manual de Tarefas após a geração do plano (regeneração via IA é tema de issue futura).

## Abandono no meio

O Desenvolvedor pode fechar a aba ou perder a conexão durante a geração do Plano (chamada à IA NVIDIA). Como a geração é assíncrona no backend, o Plano é persistido com status `Generated` independente do front permanecer aberto. Ao retornar à tela de Detalhe da Demanda, o plano gerado aparece na aba "Plano" aguardando decisão (aprovar/rejeitar). Se a sessão expirar no meio, o front intercepta o 401, limpa o token e redireciona para o login (reutilizando a lógica existente em `apiService`).

## Assume que

| Premissa | Issue que fecha |
|----------|-----------------|
| O Desenvolvedor já está autenticado com JWT (token válido em `localStorage`). | Issue #3 (US01 — Acessar o Macro2PR com conta GitHub) |
| O Desenvolvedor já criou ao menos um Projeto associado a um Repositório. | Issue #4 (US02 — Criar Projeto) |
| A Demanda já existe e pertence ao Desenvolvedor autenticado. | Issue #5 (US03 — Criar Demanda) |

## Depende de

Issue #5 (US03 — Criar Demanda) — o Desenvolvedor precisa ter uma Demanda existente para gerar um Plano de Tarefas a partir dela.

Issue #3 (US01 — Acessar o Macro2PR com conta GitHub) — o Desenvolvedor precisa estar autenticado para que a geração de plano seja atribuída a ele e para que o `TaskPlan` seja vinculado à `Demand` de um Projeto do qual ele é dono.

## Decisões de design (UI/UX)

A interface segue o `docs/design-tokens.md` e o protótipo do Figma (tela 3 — Detalhe da Demanda, aba "Plano", node-id `80:467`). A paleta segue o modo **claro** do design tokens:

| Token | Valor (claro) | Uso |
|---|---|---|
| `primaria` | `#6164F1` | botão "Aprovar Plano", badge de status, underline da tab ativa, badge de número da tarefa |
| `superficie-card` | `#FFFFFF` | fundo do card do plano e dos cards de tarefa |
| `superficie-sidebar` | `#F9FAFB` | fundo da aplicação / sidebar |
| `texto` | `#111827` | títulos, corpo principal |
| `texto-suave` | `#6B7280` | legendas, subtítulos, texto secundário |
| `perigo` | `#DC2626` | botão "Rejeitar Plano" (texto e borda) |

### Telas do protótipo Figma (seguidas nesta história)

| Tela | Nome | Descrição |
|---|---|---|
| Tela 3 (node 80:467) | Detalhe da Demanda — aba Plano | "Voltar ao Workspace", título da demanda com badge de status, chips Projeto/Repositório, barra de abas (Plano / Tarefas / Pull Request), conteúdo da aba Plano com título "Plano de Tarefas", subtítulo, card "Plano #N", estrutura de dependências (tarefas numeradas com badge, título, dependência), histórico de planos, botões "Rejeitar Plano" e "Aprovar Plano" |

### Componentes da aba Plano (reprodução fiel do Figma node 80:467)

- **Cabeçalho da aba**: título "Plano de Tarefas" (Inter SemiBold 24px) + subtítulo "Revise as Tarefas e suas dependências antes de autorizar a execução." (Inter Regular 16px, #6b7280).
- **Card do plano**: fundo branco, borda `1px solid rgba(107,114,128,0.25)`, `rounded-12px`, `p-24px`.
  - Cabeçalho do plano: identificação ("Plano #N" Inter SemiBold 18px + "Gerado para a Demanda atual" Inter Regular 12px) e badge de status ("Gerado", fundo `rgba(97,100,241,0.1)`, texto `#6164F1`, `rounded-9999px`, `px-8px py-4px`).
  - Estrutura de Dependências: seção com título "Estrutura de Dependências" (Inter SemiBold 18px) e cards de tarefa (fundo branco, borda `1px solid rgba(107,114,128,0.25)`, `rounded-12px`, `p-16px`, gap `6px`). Cada tarefa: badge numerado ("01", fundo `rgba(97,100,241,0.1)`, texto `#6164F1`, `rounded-9999px`, `px-8px py-4px`), título (Inter SemiBold 14px) e linha de dependência ("Sem dependências pendentes" ou "Depende de: Tarefa X", Inter Regular 12px, #6b7280).
  - Histórico de Planos: título "Histórico de Planos" (Inter SemiBold 14px) + entradas ("Plano #1 — Rejeitado · motivo registrado", "Plano #2 — Gerado · aguardando sua decisão", Inter Regular 12px, #6b7280).
  - Ações do Plano: botão "Rejeitar Plano" (fundo branco, borda `1px solid #dc2626`, texto `#dc2626`, ícone de rejeitar, `h-44px`, `px-16px`, `rounded-8px`) e botão "Aprovar Plano" (fundo `#6164F1`, texto branco, ícone de aprovar, `h-44px`, `px-16px`, `rounded-8px`), alinhados à direita.

### Telas relacionadas (já existentes, reutilizadas)

- Tela de Detalhe da Demanda (`/demands/:id`): já implementada em `apps/web/src/features/demands/DemandDetail.tsx` com Header, Sidebar, tabs Plano/Tarefas/Pull Request. A aba "Plano" precisa ser ativada e renderizar o conteúdo acima.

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
| normal | fundo `#6164F1`, texto `#FFFFFF` |
| hover | fundo `#4F46E5` |
| desabilitado | fundo `#C7D2FE`, texto `#9CA3AF` |

## Dúvidas em aberto

| # | Dúvida | Quem responde |
|---|--------|---------------|
| — | | |

---

### Notas de implementação (para o `plan.md`)

**Entidades novas (backend, `apps/api/prisma/schema.prisma` + migration):**
- `TaskPlan`: `id` (uuid), `demandId` (FK → Demand, sem unicidade: acumula planos rejeitados), `status` (Generated, Approved, Rejected), `rejectionReason?`, `createdAt`, `approvedAt?`, `rejectedAt?`.
- `Task`: `id` (uuid), `title`, `description`, `demandId` (FK → Demand), `planId` (FK → TaskPlan), `status` (Pending, Eligible, Executing, AwaitingReview, AwaitingDecision, Approved, Rejected), `order`, `createdAt`, `updatedAt`.
- `TaskDependency`: `taskId` + `dependsOnTaskId` (PK composto, ambas FK → Task).

**Endpoints novos (backend, protegidos por `JwtAuthGuard`):**
- `POST /demands/:id/plans` — gera um novo `TaskPlan` (status `Generated`) com Tarefas e dependências inferidas pela IA (NVIDIA API). Muda o status da `Demand` para `AwaitingPlanApproval`. Retorna o plano com tarefas. Regras CA1, CA2, CA3.
- `GET /demands/:id/plans` — lista os planos da Demanda (incluindo históricos rejeitados) para exibir o "Histórico de Planos". CA4.
- `PATCH /plans/:id/approve` — aprova o plano (status `Approved`), muda `Demand` para `PlanApproved` e as Tarefas para `Eligible`. (Cabe à US05, mas a entidade e o endpoint são criados aqui para completar o contrato.)
- `PATCH /plans/:id/reject` — rejeita o plano (status `Rejected` com `rejectionReason`), mantém `Demand` em `AwaitingPlanApproval` para permitir novo plano. (Cabe à US05, mas o endpoint é criado aqui.)

**Frontend:**
- `apiService.ts`: adicionar `generatePlan(demandId)`, `getPlans(demandId)`, `approvePlan(planId)`, `rejectPlan(planId)`.
- `DemandDetail.tsx`: ativar a aba "Plano" e renderizar o conteúdo conforme o protótipo (título, subtítulo, card do plano, estrutura de dependências, histórico, botões aprovar/rejeitar).

**IA (NVIDIA):**
- Usar endpoint gratuito da NVIDIA (NVIDIA NIM / build.nvidia.com) com a API Key já gerada para gerar, a partir do título e descrição da Demanda, uma lista de Tarefas com títulos, descrições, ordem e dependências entre si. A chamada ocorre no `TaskPlanService` (backend).

**CA3 (informações insuficientes):**
- Se a `Demand` não estiver em status `Draft` (ex.: já tem um plano `Approved` ou `InExecution`), retornar 400 informando que não é possível gerar um novo plano.
- Se a `Demand` não tiver título/descrição preenchidos, retornar 400 informando que são necessárias informações adicionais.
- Em qualquer caso, nenhuma `ExecutionAttempt` é iniciada.
