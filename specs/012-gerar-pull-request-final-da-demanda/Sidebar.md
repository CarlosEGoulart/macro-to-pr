# Sidebar — Macro2PR

**Fonte:** Figma `edq6lzgx0DPXApm2WZLpxT` — nó `27-263` (Sidebar / Developer)  
**Implementação:** `apps/web/src/features/layout/Sidebar.tsx`  
**Status:** Existe componente, mas vários itens não possuem `to` (não navegam) e faltam rotas/telas correspondentes.

---

## Seções e itens atuais (defaultSidebarSections)

### PRINCIPAL
| Item | Icone | `to` | `matchPath` | Navega? | Rota existe? | Tela existe? |
|------|-------|------|-------------|---------|--------------|--------------|
| Início / Acesso | IconInicio | `/` | `/` | ✅ | ❌ (redireciona para /projects se autenticado) | — |
| Workspace | IconWorkspace | `/projects` | `/projects` | ✅ | ✅ | ✅ (`ProjectsSelect`) |
| Detalhe da Demanda | IconDemanda | ❌ (ausente) | `/demands` | ❌ | ✅ (`/demands/:id`) | ✅ (`DemandDetail`) |
| Revisão de Resultados | IconRevisao | ❌ (ausente) | ❌ (ausente) | ❌ | ❌ | ❌ **FALTA** |

### FINANCEIRO
| Item | Icone | `to` | `matchPath` | Navega? | Rota existe? | Tela existe? |
|------|-------|------|-------------|---------|--------------|--------------|
| Créditos & Faturamento | IconCreditos | ❌ (ausente) | ❌ (ausente) | ❌ | ❌ | ❌ **FALTA** |

### GESTÃO
| Item | Icone | `to` | `matchPath` | Navega? | Rota existe? | Tela existe? |
|------|-------|------|-------------|---------|--------------|--------------|
| Contas de Desenvolvedores | IconContas | ❌ (ausente) | ❌ (ausente) | ❌ | ❌ | ❌ **FALTA** (somente Admin — US14) |

---

## Problemas identificados na Sidebar

1. **Detalhe da Demanda**: tem `matchPath: '/demands'` mas SEM `to`. Clicar não navega. Deveria ter `to: '/projects'` (workspace, onde se escolhe a demanda) ou navegar para a demanda selecionada. Atualmente a rota `/demands/:id` existe mas não há como chegar nela pelo sidebar.
2. **Revisão de Resultado**: sem `to` e sem `matchPath`. Item morto. Não existe rota nem tela.
3. **Créditos & Faturamento**: sem `to` e sem `matchPath`. Item morto. Não existe rota nem tela.
4. **Contas de Desenvolvedores**: sem `to` e sem `matchPath`. Item morto (feature US14 — Admin). Não existe rota nem tela.

---

## Rotas atualmente definidas (`App.tsx`)
| Route | Element | Comentário |
|-------|---------|------------|
| `/login` | `Login` | ✅ |
| `/projects` | `ProjectsSelect` | ✅ Workspace (seletor de projetos/demandas) |
| `/demands/:id` | `DemandDetail` | ✅ Detalhe de uma demanda específica |
| `/` (fallback) | → `/login` ou `/projects` | ✅ |
| `*` (catch-all) | → `/login` | ✅ (sem token) |

**Faltam rotas:** `/revisao-resultado`, `/creditos-faturamento`, `/contas-desenvolvedores` (ou similar, conforme Figma).

---

## Correções necessárias na Sidebar (Task 7)
- Adicionar `to` a cada item que deve navegar.
- Adicionar `matchPath` para rotas com parâmetros (`/demands/`).
- Criar rotas e telas para: Revisão de Resultado, Créditos & Faturamento, Contas de Desenvolvedores.
- Garantir que "Detalhe da Demanda" leve ao Workspace (ou à demanda selecionada) e que o front exiba a demanda criada na listagem.
