/**
 * Tela de detalhe de uma Conta de Desenvolvedor — /developers/:id.
 *
 * Reproduz fielmente o contrato CA3:
 * - Exibe título "Detalhe do Desenvolvedor"
 * - Exibe campos básicos: id, email, nome, role, data de criação
 * - NÃO exibe: access token, githubAccountId, repositórios, demandas
 * - Estado de erro quando o desenvolvedor não existe (404) ou falha de rede
 * - Usa AuthLayout (Sidebar + Header)
 *
 * Estilos inline (style) para jsdom. Design tokens do modo claro.
 */
import { type CSSProperties, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Header } from '../layout/Header';
import { Sidebar, defaultSidebarSections } from '../layout/Sidebar';
import { apiService, type DeveloperDto } from '../auth/apiService';
import { developerTokens } from './developer.tokens';

// --- Tipos ------------------------------------------------------------------
// Reutiliza o contrato de retorno de apiService.getDeveloperById (DeveloperDto)
// em vez de redefinir a interface localmente (apontamento #2 da triagem).
type DeveloperDetail = DeveloperDto;

// --- Estilos compartilhados --------------------------------------------------
const tokens = developerTokens;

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

// --- Card de detalhes --------------------------------------------------------
const cardStyle: CSSProperties = {
  backgroundColor: tokens.superficieCard,
  border: `1px solid ${tokens.border}`,
  borderRadius: 8,
  padding: tokens.xl,
  marginTop: tokens.xl,
  boxSizing: 'border-box',
} as CSSProperties;

const cardTitleStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontWeight: '600',
  fontSize: 14,
  color: tokens.texto,
  margin: '0 0 12px 0',
  lineHeight: '1.4',
} as CSSProperties;

const fieldRowStyle: CSSProperties = {
  display: 'flex',
  gap: tokens.md,
  marginBottom: tokens.md,
} as CSSProperties;

const fieldLabelStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontSize: 13,
  fontWeight: '600',
  color: tokens.textoSuave,
  minWidth: 140,
  margin: 0,
} as CSSProperties;

const fieldValueStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontSize: 14,
  color: tokens.texto,
  margin: 0,
  lineHeight: '1.5',
  wordBreak: 'break-word',
} as CSSProperties;

// --- Estado vazio / erro -----------------------------------------------------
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

const btnVoltarStyle: CSSProperties = {
  background: 'none',
  border: `1px solid ${tokens.border}`,
  borderRadius: 6,
  padding: '8px 16px',
  fontFamily: tokens.font,
  fontSize: 14,
  color: tokens.texto,
  cursor: 'pointer',
  marginTop: tokens.xl,
} as CSSProperties;

// --- Helpers -----------------------------------------------------------------
function formatDate(createdAt: string): string {
  return new Date(createdAt).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

// --- Componente principal ----------------------------------------------------
export function DeveloperDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const query = useQuery({
    queryKey: ['developer', id],
    queryFn: async () => {
      if (!id) {
        throw new Error('ID do desenvolvedor não informado.');
      }
      return apiService.getDeveloperById(id);
    },
    enabled: !!id,
    retry: false,
  });

  const developer = query.data ?? null;
  const isLoading = query.isLoading;
  const error = query.error;

  if (isLoading) {
    return (
      <section style={pageStyle}>
        <Header />
        <div style={{ padding: `${tokens.xl}px 0`, color: tokens.textoSuave, fontFamily: tokens.font }}>
          Carregando detalhe do desenvolvedor…
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section style={pageStyle}>
        <Header />
        <div style={erroStyle}>
          {error instanceof Error ? error.message : 'Erro ao carregar detalhe do desenvolvedor.'}
        </div>
      </section>
    );
  }

  if (!developer) {
    return (
      <section style={pageStyle}>
        <Header />
        <div style={vazioStyle}>
          Desenvolvedor não encontrado.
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
            Detalhe do Desenvolvedor
          </h1>
          <p style={subtitleStyle}>
            Consulte informações básicas desta Conta de Desenvolvedor para fins de suporte.
          </p>

          {/* Aviso read-only */}
          <div style={avisoStyle}>
            <div style={avisoIconStyle}>
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <circle cx="10" cy="10" r="8" stroke={tokens.primaria} strokeWidth="1.5" />
                <path d="M10 7v3M10 12h.01" stroke={tokens.primaria} strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </div>
            <div>
              <p style={avisoTituloStyle}>Esta área é somente para consulta.</p>
              <p style={avisoTextoStyle}>
                O Administrador não pode alterar dados ou operar recursos em nome do Desenvolvedor.
              </p>
            </div>
          </div>

          {/* Card de detalhes (apenas campos básicos) */}
          <div style={cardStyle}>
            <p style={cardTitleStyle}>Dados da Conta</p>

            <div style={fieldRowStyle}>
              <label htmlFor="field-id" style={fieldLabelStyle}>
                ID
              </label>
              <p id="field-id" style={fieldValueStyle}>
                {developer.id}
              </p>
            </div>
            <div style={fieldRowStyle}>
              <label htmlFor="field-email" style={fieldLabelStyle}>
                E-mail
              </label>
              <p id="field-email" style={fieldValueStyle}>
                {developer.email}
              </p>
            </div>
            <div style={fieldRowStyle}>
              <label htmlFor="field-name" style={fieldLabelStyle}>
                Nome
              </label>
              <p id="field-name" style={fieldValueStyle}>
                {developer.name}
              </p>
            </div>
            <div style={fieldRowStyle}>
              <label htmlFor="field-role" style={fieldLabelStyle}>
                Role
              </label>
              <p id="field-role" style={fieldValueStyle}>
                {developer.role}
              </p>
            </div>
            <div style={fieldRowStyle}>
              <label htmlFor="field-createdAt" style={fieldLabelStyle}>
                Criado em
              </label>
              <p id="field-createdAt" style={fieldValueStyle}>
                {formatDate(developer.createdAt)}
              </p>
            </div>
          </div>

          {/* Botão voltar */}
          <button
            type="button"
            onClick={() => navigate('/developers')}
            style={btnVoltarStyle}>
            Voltar à listagem
          </button>
        </main>
      </div>
    </section>
  );
}
