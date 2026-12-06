# Decisões — Tarefa 4, rodada 1

| # | Apontamento (resumo) | Parecer | Decisão | Justificativa |
|---|---|---|---|---|
| 1 | Duplicação de design tokens — `DeveloperDetail.tsx` redefine cores/espacamento/tipografia já existentes em `DevelopersList.tsx`, `Header.tsx`, `Sidebar.tsx` | código | aceito | Diretiva do usuário: aceitar apontamentos e pedir correção. Tokens devem ser compartilhados em um módulo único para evitar inconsistência visual. |
| 2 | Tipo `DeveloperDetail` duplica o contrato de `apiService.getDeveloperById` (mesmos campos id, email, name, role, createdAt) | código | aceito | Diretiva do usuário: aceitar apontamentos e pedir correção. Tipos devem ser compartilhados para evitar desatualização silenciosa quando o DTO do backend mudar. |
| 3 | Acessibilidade: rótulos de campo não associados programaticamente aos valores (sem `<label htmlFor>` nem `aria-labelledby`/`aria-describedby`) | código | aceito | Diretiva do usuário: aceitar apontamentos e pedir correção. Usuário de leitor de tela não consegue associar qual valor pertence a qual rótulo. |

## Resultado da triagem

Todos os 3 apontamentos foram **aceitos**. Com apontamentos aceitos na rodada de revisão 1, o fluxo volta ao **Passo 2** com um **implementador novo** (não o anterior), transcrevendo **apenas os apontamentos aceitos**. Não se repete o tutor (rodada 1 já foi explicada).

## Apontamentos a corrigir (rodada 2)

1. Extrair design tokens para um módulo compartilhado (ex.: `apps/web/src/features/developers/developer.tokens.ts` ou `apps/web/src/shared/design-tokens.ts`) e importar em `DeveloperDetail.tsx`.
2. Compartilhar o tipo `DeveloperDetail` com o retorno de `apiService.getDeveloperById` (importar o tipo ou renomear para `DeveloperDto`).
3. Associar rótulos de campo aos valores usando `<label htmlFor>` ou `aria-labelledby`/`aria-describedby` para acessibilidade de leitor de tela.
