# 03 · TELA PRINCIPAL — Detalhe da Demanda

**Fonte:** Figma `edq6lzgx0DPXApm2WZLpxT` — nó `163-2683` (frame `2:8107` "Detalhe da Demanda", 1280×1086)  
**Imagem de referência:** `Figma-Referencias/03-Detalhe-da-Demanda.png`  
**Status no projeto:** existe tela (`DemandDetail.tsx`) mas rotas/sidebar/link de navegação estão incompletos.

---

## Estrutura geral (Shell)
- **Topbar** (`126:2259` "Topbar / Developer / State", 1280×64)
  - Logo Único "M" (30×30) + wordmark "Macro2PR" (à esquerda)
  - Controles à Direita: Chip de Créditos ("22 Créditos", 127×35), Indicador "Desenvolvedor", Avatar "D" (32×32)
- **Sidebar** (`27:307` "Sidebar / Developer", 240×960) — reutilizável
- **Main Content** (`2:8169`, 1040×1022) → Container (976×901)

---

## Conteúdo da página (Main Content)

### Link "Voltar ao Workspace" (`2:8172`)
- Abaixo do header, NÃO dentro dele
- Texto: "Voltar ao Workspace" com seta ← (8.4×8.4)

### Cabeçalho da Demanda (`2:8171`, 976×118)
- **Título** (Heading 1): "Implementar validação do fluxo de pedidos" — fonte 29px
- **Badge de status**: "Em execução" (Motion / Em execução, 106×28) — badge variável por status
- **Linha de metadados** (2 chips lado a lado, 62px de altura):
  - Projeto: ícone pasta + "Projeto:" + valor forte (ex.: "empresa/checkout-service")
  - Repositório: ícone repo + "Repositório:" + valor forte (ex.: "empresa/checkout-service")

---

### Barra de Abas (Tabs) (`2:8198`, 976×32)
Três tabs com ícones e badge de contagem:
1. **Plano** — ícone (12.6×14), badge opcional
2. **Tarefas** — ícone (14.4×11), badge com contagem (ex.: "3", overlay 24×15)
3. **Pull Request** — ícone (9×11.7)

---

### ABA 1: TAREFAS (ativo por padrão) (`2:8213`, 976×703)

#### Lista de Tarefas (640×704)
- **Heading 2**: "Tarefas" (22px)
- **Descrição**: "Acompanhe dependências, Tentativas e decisões de cada Tarefa." (17px)

#### Card 1: Tarefa 1 (Aprovada) (`2:8220`, 640×148)
- Título: "Tarefa 1 — Implementar validação da operação" (17px)
- Linha: "1 Tentativa • Resultado aprovado" (15px)
- Badge: "Aprovada" (81×23, fundo rgba(97,100,241,0.1), texto #6164F1)
- Mensagem: "Execução concluída com sucesso"
- Botão: "Ver Resultado" (127×33, ícone olho)

#### Card 2: Tarefa 2 (Rejeitada) (`2:8238`, 640×269)
- Título: "Tarefa 2 — Adicionar tratamento do caso de erro"
- Linha: "1 Tentativa • Resultado rejeitado"
- Badge: "Rejeitada" (79×23)
- Aviso: "Uma Regeneração cria uma nova Tentativa e consome 1 Crédito."
- Histórico de Tentativas: "Tentativa #1 — Resultado rejeitado" + "1 Crédito consumido"
- Botão: "Ver Revisão" (104.8×31)
- Botão: "Regenerar (1 Crédito)" (178×40)

#### Card 3: Tarefa 3 (Pendente / Bloqueada) (`2:8267`, 640×196)
- Título: "Tarefa 3 — Adicionar testes da funcionalidade"
- Depende de: "Depende de: Tarefa 2" (chip)
- Badge: "Pendente" (81×23)
- Texto: "Esta Tarefa será liberada quando suas dependências forem aprovadas."
- Botão: "Iniciar execução" (148×40)

---

### Card Lateral: Política de Créditos (`2:8284`, 304×324)
- Título: "Política de Créditos"
- 5 itens:
  1. Cada Tentativa iniciada consome 1 Crédito.
  2. Se uma Tentativa terminar sem Resultado por falha atribuível ao Macro2PR, o Crédito é devolvido.
  3. Se houver Resultado, o Crédito permanece consumido mesmo que ele seja posteriormente rejeitado.
  4. Regenerar cria uma nova Tentativa e consome outro Crédito.
  5. Gerar ou rejeitar um Plano não consome Crédito.

---

## Protótipos anexos (mesma seção)
- **80:467** "Prototype / Detalhe - Plano" — aba Plano com "Plano de Tarefas", estrutura de dependências (tarefas 01/02/03), histórico de planos, botões "Rejeitar Plano" / "Aprovar Plano"
- **124:1683** "Prototype / Detalhe - Plano aprovado" — badge "Plano aprovado", tasks com estados Apta/Pendente, botão "Iniciar execução"

---

## Tokens de design (modo claro) usados nesta tela
| Token | Valor |
|-------|-------|
| primaria | `#6164F1` |
| primariaHover | `#4F46E5` |
| superficieCard | `#FFFFFF` |
| superficieSidebar | `#F9FAFB` |
| texto | `#111827` |
| textoSuave | `#6B7280` |
| perigo | `#DC2626` |
| sucesso | `#16A34A` |
| border | `#6B7280` |
| fonte | `Inter, system-ui, sans-serif` |

---

## O que falta / incoerências no front-end atual
1. **Rota `/demands/:id` existe** (`App.tsx`) e renderiza `DemandDetail`, mas o item da Sidebar "Detalhe da Demanda" não tem `to` (apenas `matchPath: '/demands'`) → não navega ao clicar.
2. **O front-end não apresenta a demanda criada**: após criar uma demanda no `ProjectsSelect` (`+ Nova Demanda`), ela não aparece automaticamente na listagem de demandas do projeto selecionado (falta recarregar/atualizar a lista).
3. **DemandDetail busca apenas dados básicos** da demanda (`getDemandById`) e não carrega tarefas/planos/PR — a aba "Pull Request" está inerte (sem conteúdo, sem ação de gerar PR).
