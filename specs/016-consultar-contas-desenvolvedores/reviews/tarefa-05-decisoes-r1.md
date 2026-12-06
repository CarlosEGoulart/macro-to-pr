# Decisões — Tarefa 5, rodada 1

| # | Apontamento (resumo) | Parecer | Decisão | Justificativa |
|---|---|---|---|---|
| 1 | Duplicação de responsabilidade do papel do usuário: `App.tsx` decodifica o JWT sozinho em vez de consumir o `AuthContext` existente | código | aceito | Diretiva do usuário: aceitar apontamentos e pedir correção. O `AuthProvider` já encapsula `role`; não deve haver duas fontes da verdade para o papel do usuário. |
| 2 | Mensagem de "Acesso negado" não é anunciada a leitores de tela | código | aceito | Diretiva do usuário: aceitar apontamentos e pedir correção. Usuário de leitor de tela precisa de feedback quando é bloqueado ao acessar `/developers` ou `/developers/:id`. |

## Resultado da triagem

Todos os 2 apontamentos foram **aceitos**. Com apontamentos aceitos na rodada de revisão 1, o fluxo volta ao **Passo 2** com um **implementador novo** (não o anterior), transcrevendo **apenas os apontamentos aceitos**. Não se repete o tutor (rodada 1 já foi explicada).

## Apontamentos a corrigir (rodada 2)

1. **Consumir o `AuthContext` existente em vez de decodificar o JWT no `App.tsx`**: o `AdminOnly` deve usar o papel do `AuthProvider` (contexto existente em `main.tsx`) em vez de fazer seu próprio `atob` sobre o payload do JWT.

2. **Anunciar a mensagem de "Acesso negado" a leitores de tela**: adicionar `role="alert"` ou `aria-live="polite"` no elemento que exibe a mensagem de acesso negado, para que seja anunciada automaticamente na mudança de rota.
