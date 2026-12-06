# 04 · TELA PRINCIPAL — Revisão de Resultado

**Fonte:** Figma `edq6lzgx0DPXApm2WZLpxT` — nó `163-2686` (frame `2:7874` "Revisão de Resultado", 1280×1460)  
**Imagem de referência:** `Figma-Referencias/04-Revisao-de-Resultado.png`  
**Status no projeto:** NÃO EXISTE — falta rota e tela. É a "Revisão de Resultados" apontada pelo usuário.

---

## Estrutura geral (Shell)
- **Topbar** (`126:2241` "Topbar / Developer / State", 1280×64) — igual às demais telas
- **Sidebar** (`27:351` "Sidebar / Developer", 240×1395.5) — reutilizável
- **MainContent** (`2:7927`, 1040×1395.5)

---

## Conteúdo da página (Main Content)

### Back Link (`2:7928`)
- Link "Voltar à Demanda" (seta ← 16×16 + texto)

### Page Header (`2:7933`, 976×70)
- **Heading 1**: "Revisão de Resultado" (29px)
- **Badge**: "Aguardando decisão" (141×23)
- **Meta chips** (3 chips, 25px):
  - Demanda: ícone + "Demanda:" + "Implementar validação do fluxo de pedidos"
  - Tarefa: ícone + "Tarefa:" + "Tarefa 2 — Adicionar tratamento do caso de erro"
  - Tentativa: "Tentativa" + "#1"

---

### Separação de Papéis (`2:7956`, 976×151)
Dois cards lado a lado (480×85 cada):
1. **EXECUÇÃO — Agente executor** (ícone terminal): "Produziu a alteração para a Tarefa"
2. **REVISÃO — Agente revisor independente** (ícone shield-check): "Analisou o escopo de forma autônoma"

**Info callout**: "A Revisão auxilia a decisão, mas a aprovação ou rejeição do Resultado pertence ao Desenvolvedor."

---

### 2-COLUMN GRID (Resultado & Revisão) (`2:7987`, 976×437.5)

#### Coluna esquerda: Resultado da Tentativa (`2:7988`, ~559×421)
- **Heading 2**: "Resultado da Tentativa" + Badge "Resultado produzido" (133×23)
- "Tentativa #1"
- Texto: "Foi produzida uma alteração para adicionar o tratamento necessário ao fluxo da Tarefa."
- **DIFF DA TENTATIVA** (`2:8000`):
  - Diff header: arquivo "src/.../validation"
  - Linhas de diff: `- comportamento anterior sem tratamento de exceção de pedido`, `+ validação adicionada para verificar integridade da operação`, `+ tratamento do caso previsto pela Tarefa com retorno estruturado`
- **Note bottom**: "Esta Tentativa produziu Resultado; o Crédito consumido permanece registrado."

#### Coluna direita: Revisão Independente (`2:8028`, ~393×416)
- **Heading 2**: "Revisão Independente" + Badge "Revisão concluída" (118×23)
- Texto: "Este Resultado foi analisado por um agente distinto daquele que executou a Tentativa."
- **PARECER**: "O Resultado atende ao objetivo principal da Tarefa e mantém o escopo solicitado."
- **OBSERVAÇÕES**:
  - "A alteração está limitada ao objetivo da Tarefa."
  - "Não foram identificados bloqueios para a decisão do Desenvolvedor."
- **Clarification Note**: "O agente revisor não aprova ou rejeita: a decisão é exclusiva do Desenvolvedor."

---

### Decisão do Desenvolvedor (`2:8058`, 976×204)
- **Heading 2**: "Decisão do Desenvolvedor"
- Texto explicativo sobre aprovar/rejeitar e impacto nas dependências e Regeneração.
- **Actions** (`2:8063`):
  - Botão: "Aprovar Resultado" (180×44, ícone)
  - Botão: "Rejeitar Resultado" (180×44, ícone)
  - Link: "Voltar à Demanda"

---

### Histórico da Tarefa (`2:8070`, 976×301)
- **Heading 2**: "Histórico da Tarefa"
- Timeline com divider vertical:
  1. "Tentativa #1 iniciada" / "1 Crédito consumido"
  2. "Resultado produzido pelo Agente executor" / "Código de validação estruturado gerado com sucesso"
  3. "Revisão concluída pelo Agente revisor independente" / "Parecer positivo sem apontamento de bloqueios"
  4. "Aguardando decisão do Desenvolvedor (atual)" / "Decisão necessária para prosseguir com as dependências"

---

## Protótipos anexos (mesma seção)
- **119:1608** "Prototype / Revisão - Tarefa 1" — estado "Aguardando decisão" (com botões Aprovar/Rejeitar)
- **124:2167** "Prototype / Revisão - Tarefa 1 decisão" — estado após decisão ("Este Resultado já foi aprovado pelo Desenvolvedor...")

---

## Tokens de design (modo claro)
Mesmos tokens da tela 03 (Detalhe da Demanda).

---

## O que falta / incoerências no front-end atual
1. **Não existe rota nem tela de "Revisão de Resultado"**. O item da Sidebar "Revisão de Resultado" não tem `to` nem `matchPath` → não navega.
2. Não há componente que exiba o diff da tentativa, o parecer da revisão independente, nem as ações "Aprovar Resultado" / "Rejeitar Resultado".
3. Não há tela que receba parâmetros de demanda + tarefa + tentativa para exibir a revisão.
