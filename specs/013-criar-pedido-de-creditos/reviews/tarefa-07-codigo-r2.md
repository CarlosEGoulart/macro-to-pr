# Parecer — Tarefa 7, rodada 2 — revisor-codigo

Veredito: APROVADO

Apontamentos (se houver):
- Nenhum bloqueio. O apontamento da triagem foi verificado e está devidamente corrigido.

Sugestões (não entram na triagem, mas relate se houver):
- O teste utiliza `fireEvent` do `@testing-library/react`, enquanto a stack declarada em `docs/architecture.md` (seção 7) lista `@testing-library/user-event` como dependência de teste do web. `fireEvent` é parte da própria React Testing Library e funciona, mas o uso de `user-event` seria mais alinhado à stack declarada e a interações mais realistas. (Sugestão, não bloqueio.)

Observações:
- **Apontamento 1 verificado — corrigido:** `CreditOrder` está importado na linha 20 de `CreditPurchase.tsx` (`import { listCreditPackages, createCreditOrder, CreditOrder, ApiError } from './apiService';`). O erro `Cannot find name 'CreditOrder'` do `tsc --noEmit` está eliminado.
- **Ordem de hooks verificada:** todas as declarações `useState` (`selectedPackageId`, `error`, `createdOrder`) vêm ANTES do `useMutation`. O `createdOrder` é declarado com um comentário explícito sobre evitar TDZ, imediatamente antes do `useMutation` (diff de `CreditPurchase.tsx`).
- **Escopo de arquivos respeitado:** `git diff 05dd657 --name-only` retorna apenas `apps/web/src/features/credits/CreditPurchase.test.tsx`, `CreditPurchase.tsx` e `apiService.ts`. Não há alteração em `apps/api/**`, `schema.prisma`, migrations, `app.module.ts`, `spec.md` nem `plan.md`.
- **Camada de serviço única:** `apiService.ts` concentra as chamadas via `creditRequest()` (único ponto de `fetch`). Os componentes não chamam `fetch` diretamente; usam `listCreditPackages` / `createCreditOrder`.
- **JWT em toda chamada:** `creditRequest` lê o token de `localStorage` e injeta `Authorization: Bearer <token>` em todas as chamadas à API (GET `/credit-packages` e POST `/credit-orders`). O teste confirma o header `authorization: Bearer meu-token-jwt-123`.
- **Convenções do frontend:** React 18 hooks (`useState`, `useCallback`, `useQuery`, `useMutation`, `useQueryClient`), TanStack Query, Vitest + React Testing Library. TypeScript com tipos explícitos (`CreditOrder`, `ApiError`). Imports relativos sem extensão (`./apiService`) são válidos sob a resolução de bundler do Vite/TypeScript — não é violação.
- Não foi possível executar `npm run test --workspace=web` neste ambiente (bloqueio de shell), mas a análise estática do diff está completa e não aponta violações arquiteturais.
