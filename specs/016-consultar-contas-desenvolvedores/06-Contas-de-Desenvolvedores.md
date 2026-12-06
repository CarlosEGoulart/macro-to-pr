# 06 · TELA PRINCIPAL — Contas de Desenvolvedores

**Fonte:** Figma `edq6lzgx0DPXApm2WZLpxT` — nó `163-2692` (frame `2:7491`, 1280×1024)  
**Imagem de referência:** `Figma-Referencias/06-Contas-de-Desenvolvedores.png`  
**Status:** front-end a implementar na Issue 16 (US14 — Consultar contas de Desenvolvedores)

---

## Estrutura geral (Shell)
- **Topbar** (`44:408` "Header - TOPBAR ADMIN MASTER", 1280×64)
- **Sidebar** (`24:456` "Sidebar / Admin", 240×960)
- **Main** (`2:7516` "Main - MAIN: CONTAS DE DESENVOLVEDORES", 1040×960)

---

## Conteúdo da página (Main Content)

### Cabeçalho da Página (`2:7517`, 976×52)
- **Heading 1**: "Contas de Desenvolvedores" (29px)
- **Subtítulo**: "Consulte informações básicas das Contas de Desenvolvedores para fins de suporte." (19px)

### Aviso Informativo Read-Only (`2:7522`, 976×72)
- Ícone SVG (20×20)
- **Heading 2**: "Esta área é somente para consulta." (17px)
- Texto: "O Administrador não pode alterar dados ou operar recursos em nome do Desenvolvedor." (17px)

### Área de Busca (`2:7531`, 976×51)
- Input de busca (384×43, border radius 8px)
- Placeholder: "Buscar por nome ou Conta GitHub"
- Ícone de lupa (20×20)

### Tabela Read-Only das Contas de Desenvolvedores (`2:7539`, 976×376)
- **Colunas**: DESENVOLVEDOR | CONTA GITHUB
- **Cada linha**:
  - Avatar (32×32, overlay com iniciais, ex.: "AM", "CS", "MS", "RC", "JP")
  - Nome do desenvolvedor (ex.: "Ana Martins", "Carlos Silva", "Marina Souza", "Rafael Costa", "João Pereira")
  - Conta GitHub (ex.: "@ana-martins", "@carlos-silva", "@marina-souza", "@rafael-costa", "@joao-pereira")
- 5 linhas de exemplo no protótipo

---

## Tokens de design (modo claro)
Mesmos tokens do projeto:
| Token | Valor |
|-------|-------|
| primaria | `#6164F1` |
| texto | `#111827` |
| textoSuave | `#6B7280` |
| border | `#6B7280` |
| fonte | `Inter, system-ui, sans-serif` |

---

## O que falta / incoerências no front-end atual
1. **Não existe tela de "Contas de Desenvolvedores"**. Não há rota nem componente.
2. **Não existe rota protegida para Admin** que exiba esta tela.
3. **Não existe componente de tabela read-only** com busca e paginação para listar desenvolvedores.
4. **Não existe tela de detalhe do desenvolvedor** que exclua campos sensíveis (access token, githubAccountId, repositórios, demandas).
