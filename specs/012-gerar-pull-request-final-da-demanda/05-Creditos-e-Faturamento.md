# 05 · TELA PRINCIPAL — Créditos & Faturamento

**Fonte:** Figma `edq6lzgx0DPXApm2WZLpxT` — nó `163-2689` (frame `2:7599` "Créditos & Faturamento", 1280×1251)  
**Imagem de referência:** `Figma-Referencias/05-Creditos-e-Faturamento.png`  
**Status no projeto:** NÃO EXISTE — falta rota e tela. É o "Créditos & Faturamento" apontado pelo usuário.

---

## Estrutura geral (Shell)
- **Topbar** — igual às demais telas (logo, chip de créditos, desenvolvedor, avatar)
- **Sidebar** — reutilizável
- **Main Content** → Container (976×1123)

---

## Conteúdo da página (Main Content)

### Header (`2:7663`, 976×52)
- **Heading 1**: "Créditos & Faturamento" (29px)
- **Subtítulo**: "Consulte seu Saldo, adquira Créditos e acompanhe seus Pedidos e movimentações." (19px)

---

### Seção 2 — Saldo Disponível (Hero Summary Card) (`2:7668`, 976×147)
- Título: "Saldo disponível" (17px)
- Valor: "24 Créditos" (39px, com ícone 40×40)
- Helper: "Cada nova Tentativa de execução consome 1 Crédito."

---

### Seção 4 — Pedido Atual (US11 & US12 - Pedido em Andamento) (`2:7745`, 976×377)
- Título: "Pedido Atual" + "ID: #1042"
- **Status Badge**: "Aguardando pagamento" (Neutral / Primary opacity, SEM amarelo/amber warning)
- **Pacote selecionado**: "25 Créditos"
- **Valor total**: "R$ 45,00"
- **Helper informativo**: "Conclua o pagamento na etapa externa para liberar seus Créditos. Caso saia sem confirmar, seu Pedido permanecerá salvo e aguardando confirmação sem alteração no saldo."
- **Actions** (`2:7773`):
  - Botão: "Voltar" (73×43, ícone voltar)
  - Botão: "Continuar para pagamento" (249×44, ícone)

> ⚠️ Nota: "No internal credit card inputs, purely navigational" — não há inputs de cartão internos; é puramente navegacional para o gateway externo.

---

### Seção 5 — Histórico de Movimentações (US13) (`2:7781`, 976×387)
- **Heading 2**: "Histórico" (22px)
- Subtítulo: "Acompanhe entradas por compra, consumos por Tentativa e devoluções." (17px)
- **Tabela** (colunas: DATA | DESCRIÇÃO | CRÉDITOS | SALDO | STATUS):
  - Row 1: "Hoje, 14:30" | "Pedido #1042 — Compra de 25 Créditos" | — | — | Badge "Aguardando pagamento"
  - Row 2: "Ontem, 16:15" | "Compra de Créditos — 10 Créditos" | +10 Créditos | +10 Créditos | Badge "Pago"
  - Row 3: "Ontem, 11:20" | "Devolução — Tentativa #17 (Falha sem Resultado)" | +1 Crédito | +1 Crédito | Badge "Devolvido"
  - Row 4: "Ontem, 10:45" | "Consumo — Tentativa #18 (Execução de Tarefa)" | -1 Crédito | -1 Crédito | Badge "Consumido"
  - Row 5: "22 Out" | "Consumo — Tentativa #17 (Execução de Tarefa)" | -1 Crédito | -1 Crédito | Badge "Consumido"

---

## Protótipos anexos (mesma seção)
- **87:1197** "Prototype / Créditos - Seleção de Pacote" — seção "Comprar Créditos" (US11): cards de pacote (10 Créditos R$ 20,00 / 25 Créditos R$ 45,00 selecionado / 50 Créditos R$ 80,00), botão "Comprar Créditos", alguns marcados "Indisponível"
- **74:727** "Prototype / Pagamento externo" — etapa externa: "Concluir pagamento do Pedido #1042", "25 Créditos · R$ 45,00", botões "Confirmar pagamento", "Retornar ao Macro2PR sem confirmação", "Sair sem confirmar", "Pagamento não aprovado"
- **74:321** "Prototype / Créditos - Pago" — estado após pagamento: Saldo "49 Créditos", status "Pago", feedback "Pagamento confirmado. 25 Créditos foram adicionados ao seu Saldo.", botão "Comprar mais Créditos"

---

## Tokens de design (modo claro)
Mesmos tokens da tela 03 (Detalhe da Demanda).

---

## O que falta / incoerências no front-end atual
1. **Não existe rota nem tela de "Créditos & Faturamento"**. O item da Sidebar "Créditos & Faturamento" não tem `to` → não navega.
2. Não há tela que exiba: Saldo disponível, Pedido Atual com status de pagamento, botão "Continuar para pagamento", tabela de Histórico de Movimentações (DATA/DESCRIÇÃO/CRÉDITOS/SALDO/STATUS).
3. Não há integração com a etapa externa de pagamento (pagamento externo) nem com o feedback de pagamento confirmado.
4. O componente `CreditPurchase.tsx` existe (lista pacotes e cria pedido) mas não está conectado a nenhuma rota nem à tela "Créditos & Faturamento".
