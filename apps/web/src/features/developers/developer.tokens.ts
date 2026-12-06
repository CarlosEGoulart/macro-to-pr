/**
 * Design tokens compartilhados das telas de Desenvolvedores (modo claro).
 * Reutilizados por DevelopersList.tsx, DeveloperDetail.tsx, Header.tsx e Sidebar.tsx.
 */
export const developerTokens = {
  // Cores
  primaria: '#6164F1',
  superficieCard: '#FFFFFF',
  superficieSidebar: '#F9FAFB',
  texto: '#111827',
  textoSuave: '#6B7280',
  border: '#6B7280',
  error: '#DC2626',

  // Espaçamento (px)
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  '2xl': 32,

  // Tipografia
  font: 'Inter, system-ui, sans-serif',
} as const;

export type DeveloperTokens = typeof developerTokens;
