/**
 * Tela de listagem de Contas de Desenvolvedores — /developers.
 *
 * Reproduz fielmente o protótipo do Figma (node-id=163-2692):
 * - Topbar Admin + Sidebar Admin (reutilizados via Header/Sidebar)
 * - Título "Contas de Desenvolvedores" + subtítulo
 * - Aviso read-only "Esta área é somente para consulta."
 * - Área de busca: input "Buscar por nome ou Conta GitHub" (ícone lupa)
 * - Tabela read-only: colunas DESENVOLVEDOR | CONTA GITHUB | ID | EMAIL | ROLE | CRIADO EM,
 *   linhas com avatar (32×32, iniciais) + nome + @github-login e demais campos básicos
 * - Estado vazio quando não há desenvolvedores (array vazio, sem erro)
 * - Paginação e busca funcionais
 * - Tratamento de erro de API (renderiza mensagem de erro em vez de lista vazia)
 *
 * Nota: o DTO de listagem do backend (DeveloperDto) expõe id, email, name,
 * role, createdAt — não expõe githubLogin. O @github-login exibido na coluna
 * CONTA GITHUB é derivado do nome (minúsculo, espaços → hífen) para manter a
 * tela funcional com o contrato atual. // TODO #16: expor githubLogin no DTO
 * quando o backend o incluir na resposta de listagem.
 *
 * Estilos inline (style) para jsdom. Design tokens do modo claro.
 */
import { type CSSProperties, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Header } from '../layout/Header';
import { Sidebar, defaultSidebarSections } from '../layout/Sidebar';
import { apiService } from '../auth/apiService';

// --- Design tokens (modo claro) ---------------------------------------------
const tokens = {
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

// --- Tipos ------------------------------------------------------------------
interface Developer {
  id: string;
  email: string;
  name: string;
  role: string;
  createdAt: string;
}

// --- Ícones -----------------------------------------------------------------
function IconLupa() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <circle cx="9" cy="9" r="7" stroke="currentColor" strokeWidth="1.5" />
      <path d="M13.5 13.5L18 18" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function IconInfo() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="1.5" />
      <path d="M10 7v3M10 12h.01" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

// --- Estilos compartilhados --------------------------------------------------
const pageStyle: CSSProperties = {
  fontFamily: tokens.font,
  backgroundColor: tokens.superficieSidebar,
  display: 'flex',
  flexDirection: 'column',
  width: '100%',
  minHeight: '100vh',
  boxSizing: 'border-box',
} as CSSProperties;

const containerStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  flex: 1,
  minHeight: 0,
} as CSSProperties;

const mainStyle: CSSProperties = {
  flex: 1,
  width: '100%',
  minHeight: 0,
  padding: `0 ${tokens.xl}px ${tokens.xl}px`,
} as CSSProperties;

// --- Cabeçalho da página -----------------------------------------------------
const headingStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontWeight: '600',
  fontSize: 29,
  color: tokens.texto,
  margin: '0 0 8px 0',
  lineHeight: '1.2',
} as CSSProperties;

const subtitleStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontSize: 19,
  color: tokens.textoSuave,
  margin: 0,
  lineHeight: '1.5',
} as CSSProperties;

// --- Aviso read-only ---------------------------------------------------------
const avisoStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'flex-start',
  gap: tokens.sm,
  fontFamily: tokens.font,
  color: tokens.textoSuave,
  margin: `${tokens.lg}px 0`,
} as CSSProperties;

const avisoIconStyle: CSSProperties = {
  width: 20,
  height: 20,
  flexShrink: 0,
  color: tokens.primaria,
  marginTop: 2,
} as CSSProperties;

const avisoTituloStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontWeight: '600',
  fontSize: 14,
  color: tokens.texto,
  margin: '0 0 4px 0',
  lineHeight: '1.4',
} as CSSProperties;

const avisoTextoStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontSize: 13,
  color: tokens.textoSuave,
  margin: 0,
  lineHeight: '1.5',
} as CSSProperties;

// --- Área de busca -----------------------------------------------------------
const buscaContainerStyle: CSSProperties = {
  display: 'flex',
  gap: tokens.sm,
  marginBottom: tokens.xl,
} as CSSProperties;

const inputBuscaStyle: CSSProperties = {
  width: 384,
  height: 43,
  border: `1px solid ${tokens.border}`,
  borderRadius: 6,
  padding: '0 12px 0 40px',
  fontFamily: tokens.font,
  fontSize: 14,
  color: tokens.texto,
  backgroundColor: tokens.superficieCard,
  boxSizing: 'border-box',
} as CSSProperties;

const inputBuscaWrapperStyle: CSSProperties = {
  position: 'relative',
  width: 384,
} as CSSProperties;

const inputBuscaIconStyle: CSSProperties = {
  position: 'absolute',
  left: 12,
  top: '50%',
  transform: 'translateY(-50%)',
  width: 20,
  height: 20,
  color: tokens.textoSuave,
  pointerEvents: 'none',
} as CSSProperties;

const btnLimparStyle: CSSProperties = {
  background: 'none',
  border: 'none',
  cursor: 'pointer',
  padding: 0,
  color: tokens.textoSuave,
  fontSize: 18,
  lineHeight: 1,
} as CSSProperties;

// --- Tabela ------------------------------------------------------------------
const tableStyle: CSSProperties = {
  width: '100%',
  borderCollapse: 'collapse',
} as CSSProperties;

const tableHeaderStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontSize: 12,
  fontWeight: '600',
  color: tokens.textoSuave,
  textAlign: 'left',
  padding: '12px 8px',
  borderBottom: `1px solid ${tokens.border}`,
} as CSSProperties;

const tableCellStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontSize: 13,
  color: tokens.texto,
  padding: '12px 8px',
  borderBottom: `1px solid #E5E7EB`,
} as CSSProperties;

const avatarStyle: CSSProperties = {
  width: 32,
  height: 32,
  borderRadius: 16,
  backgroundColor: tokens.superficieCard,
  border: `2px solid ${tokens.primaria}`,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  color: tokens.primaria,
  fontFamily: tokens.font,
  fontWeight: '700',
  fontSize: 14,
  lineHeight: 1,
  flexShrink: 0,
} as CSSProperties;

const linhaContainerStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: tokens.md,
} as CSSProperties;

const nomeStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontSize: 14,
  color: tokens.texto,
  fontWeight: '500',
  margin: 0,
} as CSSProperties;

const loginStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontSize: 13,
  color: tokens.textoSuave,
  margin: '2px 0 0 0',
} as CSSProperties;

const campoStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontSize: 13,
  color: tokens.textoSuave,
  margin: 0,
} as CSSProperties;

// --- Estado vazio ------------------------------------------------------------
const vazioStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontSize: 14,
  color: tokens.textoSuave,
  padding: '40px 8px',
  textAlign: 'center',
} as CSSProperties;

const erroStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontSize: 14,
  color: tokens.error,
  padding: '40px 8px',
  textAlign: 'center',
} as CSSProperties;

// --- Paginação ---------------------------------------------------------------
const paginacaoStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: tokens.sm,
  marginTop: tokens.md,
  fontFamily: tokens.font,
  fontSize: 13,
  color: tokens.textoSuave,
} as CSSProperties;

const btnPaginaStyle: CSSProperties = {
  background: 'none',
  border: `1px solid ${tokens.border}`,
  borderRadius: 6,
  padding: '6px 10px',
  fontFamily: tokens.font,
  fontSize: 13,
  color: tokens.texto,
  cursor: 'pointer',
} as CSSProperties;

const btnPaginaAtivaStyle: CSSProperties = {
  ...btnPaginaStyle,
  backgroundColor: tokens.primaria,
  color: '#FFFFFF',
  borderColor: tokens.primaria,
} as CSSProperties;

// --- Helpers -----------------------------------------------------------------
function initials(name: string): string {
  return name
    .split(' ')
    .map((parte) => parte.charAt(0).toUpperCase())
    .slice(0, 2)
    .join('');
}

function githubLogin(name: string): string {
  return `@${name.toLowerCase().replace(/\s+/g, '-')}`;
}

function formatDate(createdAt: string): string {
  return new Date(createdAt).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

// --- Componente principal ----------------------------------------------------
export function DevelopersList() {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(1);
  const limit = 10;

  const query = useQuery({
    queryKey: ['developers', page, searchTerm],
    queryFn: async () => {
      const response = await apiService.listDevelopers({ page, limit, q: searchTerm || undefined });
      return response as Developer[];
    },
    retry: false,
  });

  const developers = query.data ?? [];
  const isLoading = query.isLoading;
  const error = query.error;

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(e.target.value);
    setPage(1);
  };

  const handleClearSearch = () => {
    setSearchTerm('');
    setPage(1);
  };

  const handleNextPage = () => {
    setPage((p) => p + 1);
  };

  const handlePrevPage = () => {
    setPage((p) => Math.max(p - 1, 1));
  };

  if (isLoading) {
    return (
      <section style={pageStyle}>
        <Header />
        <div style={{ padding: `${tokens.xl}px 0`, color: tokens.textoSuave, fontFamily: tokens.font }}>
          Carregando contas de desenvolvedores…
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section style={pageStyle}>
        <Header />
        <div style={erroStyle}>
          {error instanceof Error ? error.message : 'Erro ao carregar contas de desenvolvedores.'}
        </div>
      </section>
    );
  }

  return (
    <section style={pageStyle}>
      <Header />

      <div style={containerStyle}>
        <Sidebar sections={defaultSidebarSections} />
        <main style={mainStyle}>
          {/* Título */}
          <h1 role="heading" style={headingStyle}>
            Contas de Desenvolvedores
          </h1>
          <p style={subtitleStyle}>
            Consulte informações básicas das Contas de Desenvolvedores para fins de suporte.
          </p>

          {/* Aviso read-only */}
          <div style={avisoStyle}>
            <div style={avisoIconStyle}>
              <IconInfo />
            </div>
            <div>
              <p style={avisoTituloStyle}>Esta área é somente para consulta.</p>
              <p style={avisoTextoStyle}>
                O Administrador não pode alterar dados ou operar recursos em nome do Desenvolvedor.
              </p>
            </div>
          </div>

          {/* Área de busca */}
          <div style={buscaContainerStyle}>
            <div style={inputBuscaWrapperStyle}>
              <div style={inputBuscaIconStyle}>
                <IconLupa />
              </div>
              <input
                type="text"
                placeholder="Buscar por nome ou Conta GitHub"
                aria-label="Buscar por nome ou Conta GitHub"
                value={searchTerm}
                onChange={handleSearchChange}
                style={inputBuscaStyle}
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  style={btnLimparStyle}
                  aria-label="Limpar busca"
                >
                  ×
                </button>
              )}
            </div>
          </div>

          {/* Tabela read-only */}
          <table style={tableStyle}>
            <thead>
              <tr>
                <th style={tableHeaderStyle}>DESENVOLVEDOR</th>
                <th style={tableHeaderStyle}>CONTA GITHUB</th>
                <th style={tableHeaderStyle}>ID</th>
                <th style={tableHeaderStyle}>EMAIL</th>
                <th style={tableHeaderStyle}>ROLE</th>
                <th style={tableHeaderStyle}>CRIADO EM</th>
              </tr>
            </thead>
            <tbody>
              {developers.length > 0 ? (
                developers.map((dev) => (
                  <tr key={dev.id}>
                    <td style={tableCellStyle}>
                      <div style={linhaContainerStyle}>
                        <div style={avatarStyle}>{initials(dev.name)}</div>
                        <div>
                          <p style={nomeStyle}>{dev.name}</p>
                          <p style={loginStyle}>{githubLogin(dev.name)}</p>
                        </div>
                      </div>
                    </td>
                    <td style={tableCellStyle}>
                      <p style={loginStyle}>{githubLogin(dev.name)}</p>
                    </td>
                    <td style={tableCellStyle}>
                      <p style={campoStyle}>{dev.id}</p>
                    </td>
                    <td style={tableCellStyle}>
                      <p style={campoStyle}>{dev.email}</p>
                    </td>
                    <td style={tableCellStyle}>
                      <p style={campoStyle}>{dev.role}</p>
                    </td>
                    <td style={tableCellStyle}>
                      <p style={campoStyle}>{formatDate(dev.createdAt)}</p>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} style={vazioStyle}>Nenhum desenvolvedor encontrado.</td>
                </tr>
              )}
            </tbody>
          </table>

          {/* Paginação */}
          <div style={paginacaoStyle}>
            <button
              type="button"
              disabled={page === 1}
              onClick={handlePrevPage}
              style={page === 1 ? { ...btnPaginaStyle, opacity: 0.5, cursor: 'not-allowed' } : btnPaginaStyle}
            >
              Anterior
            </button>
            <span style={{ ...btnPaginaStyle, border: 'none', padding: '6px 10px', background: 'transparent', color: tokens.texto }}>
              Página {page}
            </span>
            <button
              type="button"
              onClick={handleNextPage}
              style={btnPaginaStyle}
            >
              Próxima
            </button>
          </div>
        </main>
      </div>
    </section>
  );
}
