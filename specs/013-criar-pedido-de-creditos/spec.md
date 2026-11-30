---
issue: 13
status: aprovada   # rascunho | aprovada
---

# US11 — Criar Pedido de Créditos

## O problema

O Desenvolvedor já acessa o Macro2PR com sua conta GitHub (US01) e pode criar Projetos e Demandas, mas não tem como adquirir Créditos de execução. Sem créditos, não há como iniciar a execução de nenhuma Tarefa (RN04 exige crédito disponível antes de cada Tentativa). O Desenvolvedor precisa registrar a intenção de compra de um Pacote de créditos e obter um Pedido que aguarde confirmação de pagamento.

## A história

**Como** Desenvolvedor, **eu quero** criar um Pedido de créditos escolhendo um pacote disponível, **para que** eu possa iniciar a compra de créditos de execução.

<!-- O mesmo texto da story no `docs/prd.md` (US11). Se divergir, o PRD é quem manda. -->

## Critérios de aceite

- [ ] **CA1 — Dado** que estou autenticado e existe um Pacote de créditos ativo disponível, **quando** escolho um pacote e confirmo a intenção de compra, **então** é criado um Pedido de créditos associado à minha conta, registrando a quantidade de créditos e o preço do pacote (copiado no momento da criação), com status `Aguardando pagamento`, e nenhum crédito é adicionado ao meu Saldo.
- [ ] **CA2 — Dado** que escolho um Pacote de créditos que não existe ou está inativo, **quando** tento criar o Pedido, **então** a criação é impedida e sou informado do motivo.
- [ ] **CA3 — Dado** que um Pedido de créditos foi criado, **quando** consulto meu Saldo, **então** os créditos daquele Pedido ainda não estão disponíveis para uso enquanto o pagamento não for confirmado.
- [ ] **CA4 — Dado** que tento criar um Pedido de créditos em nome de outro Desenvolvedor, **quando** realizo a ação, **então** ela é impedida e sou informado de que não tenho permissão.
- [ ] **CA5 — Dado** que o Desenvolvedor fecha a etapa externa de pagamento ou abandona-a antes de visualizar a confirmação (nó vermelho da Jornada 1), **quando** retorna ao Macro2PR, **então** o Pedido permanece registrado em `Aguardando pagamento`, nenhum crédito é adicionado ao Saldo e o pagamento não é repetido automaticamente; ele consulta o Pedido original pelo histórico e vê seu estado atual.

## Fora de escopo

- Iniciar a etapa externa de pagamento e o webhook de confirmação do meio de pagamento (US12).
- Tela própria de consulta de Saldo e histórico de movimentações (US13) — CA3 apenas verifica que o Saldo não foi alterado pela criação do Pedido.
- Cadastro e edição de Pacotes de créditos pelo Admin (fora de escopo do produto; os pacotes vêm do seed).
- Alterar manualmente o estado de um pagamento (PRD, seção Atores).
- Execução de Tarefas, Revisão de resultado e Geração de Pull Request final (US06-US10).

## Abandono no meio

O Desenvolvedor pode fechar a aba ou perder a conexão ao escolher o pacote ou ao confirmar a compra. Como a criação do Pedido é síncrona no backend (inserção em banco), se a resposta não chegar ao front, o Desenvolvedor pode tentar novamente ao retornar à tela de compra; o Pedido só existe se a operação foi concluída no banco. Se o abandono acontecer na etapa externa de pagamento (depois do Pedido criado), o Pedido permanece em `Aguardando pagamento`, nenhum crédito é liberado e o pagamento não é repetido — ao voltar, o Desenvolvedor consulta o Pedido original pelo histórico e vê o estado atual (`Aguardando pagamento`, `Pago` ou `Não pago`), sem repetir o pagamento nem liberar créditos sem confirmação confiável (RN09, decisão sobre o nó vermelho de `docs/user-flows.md`).

## Assume que

| Premissa | Issue que fecha |
| --- | --- |
| O Desenvolvedor já está autenticado com JWT (token válido). | Issue #3 (US01 — Acessar o Macro2PR com conta GitHub) |
| Os Pacotes de Créditos estão populados no banco via seed executada nesta issue. | Issue #13 (esta) — tarefa de seed de pacotes |

## Depende de

Issue #3 (US01 — Acessar o Macro2PR com conta GitHub) — o Pedido só pode ser vinculado ao Desenvolvedor autenticado pelo token.

## Dúvidas em aberto

<!-- 🚪 Esta seção precisa estar VAZIA antes de você aprovar. -->

| # | Dúvida | Quem responde |
| --- | --- | --- |
