/**
 * Tela de Regeneração de Tarefa — /tarefas/:id/regenerar.
 *
 * Reproduz o protótipo do Figma (fileKey: edq6lzgx0DPXApm2WZLpxT, node: 80:467)
 * com foco em acessibilidade (contraste, teclado, leitor de tela, labels claros).
 *
 * Fluxo:
 * 1. Exibe a Tarefa selecionada (vinda da rota).
 * 2. Ao clicar em "Solicitar Regeneração", chama POST /tarefas/:id/regenerar.
 * 3. CA1: sucesso → exibe confirmação de nova Tentativa iniciada.
 * 4. CA3: 400 (sem resultado rejeitado) → exibe erro com motivo.
 * 5. CA4: 400 (saldo insuficiente) → exibe erro de saldo insuficiente.
 * 6. CA5: 403 (pertence a outro desenvolvedor) → exibe erro de permissão.
 *
 * Estilos inline (style) para jsdom, seguindo os design tokens do modo claro.
 */
import { type CSSProperties, useState } from 'react';
import { useParams } from 'react-router-dom';
import { apiService } from '../auth/apiService';
import { ApiError } from '../auth/apiService';

// --- Design tokens (modo claro) ---------------------------------------------
const tokens = {
  primaria: '#6164F1',
  primariaHover: '#4F46E5',
  superficieCard: '#FFFFFF',
  superficieSidebar: '#F9FAFB',
  texto: '#111827',
  textoSuave: '#6B7280',
  perigo: '#DC2626',
  sucesso: '#16A34A',
  border: '#6B7280',

  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  '2xl': 32,

  font: 'Inter, system-ui, sans-serif',
} as const;

// --- Estilos ----------------------------------------------------------------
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

const columnsStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'row',
  gap: tokens.xl,
} as CSSProperties;

const leftColumnStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: tokens.md,
  flex: 1,
  minWidth: 0,
} as CSSProperties;

const rightColumnStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: tokens.md,
  width: 320,
  flexShrink: 0,
} as CSSProperties;

const backLinkStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: tokens.sm,
  color: tokens.textoSuave,
  textDecoration: 'none',
  cursor: 'pointer',
  fontFamily: tokens.font,
  fontSize: 12,
  marginBottom: tokens.xs,
} as CSSProperties;

const sectionTitleStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontWeight: '600',
  fontSize: 24,
  color: tokens.texto,
  margin: '0 0 4px 0',
  lineHeight: '1.2',
} as CSSProperties;

const sectionDescriptionStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontSize: 14,
  color: tokens.textoSuave,
  margin: 0,
  lineHeight: '1.5',
} as CSSProperties;

const taskCardStyle: CSSProperties = {
  backgroundColor: tokens.superficieCard,
  border: `1px solid ${tokens.border}`,
  borderRadius: 12,
  padding: '25px',
  display: 'flex',
  flexDirection: 'column',
  gap: tokens.lg,
  width: '100%',
  boxShadow: '0px 1px 2px 0px rgba(0,0,0,0.05)',
} as CSSProperties;

const taskHeaderStyle: CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'flex-start',
  gap: tokens.md,
} as CSSProperties;

const taskNumberTitleStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontWeight: '400',
  fontSize: 14,
  color: tokens.texto,
  margin: 0,
  lineHeight: '1.4',
} as CSSProperties;

const actionsRowStyle: CSSProperties = {
  display: 'flex',
  gap: tokens.sm,
  marginTop: 13,
} as CSSProperties;

const actionButtonStyle: (bg: string, fg: string, padding?: string) => CSSProperties = (
  bg,
  fg,
  padding = '8px 13px',
) => ({
  backgroundColor: bg,
  color: fg,
  border: 'none',
  borderRadius: 6,
  padding,
  fontFamily: tokens.font,
  fontSize: 12,
  fontWeight: '400',
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  gap: 8,
  lineHeight: '1',
  minHeight: 40,
} as CSSProperties);

const messageBoxStyle: (bg: string, border: string, fg: string) => CSSProperties = (
  bg,
  border,
  fg,
) => ({
  backgroundColor: bg,
  border: `1px solid ${border}`,
  borderRadius: 8,
  padding: '13px',
  display: 'flex',
  alignItems: 'center',
  gap: tokens.md,
  width: '100%',
} as CSSProperties);

const panelCardStyle: CSSProperties = {
  backgroundColor: tokens.superficieCard,
  border: `1px solid ${tokens.border}`,
  borderRadius: 10,
  padding: '20px 24px',
  display: 'flex',
  flexDirection: 'column',
  gap: 16,
  width: '100%',
} as CSSProperties;

const panelTitleStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontWeight: '600',
  fontSize: 14,
  color: tokens.texto,
  margin: 0,
  lineHeight: '1.4',
} as CSSProperties;

const panelItemStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'flex-start',
  gap: 8,
} as CSSProperties;

const panelIconStyle: CSSProperties = {
  width: 16,
  height: 16,
  flexShrink: 0,
  marginTop: 2,
} as CSSProperties;

const panelTextStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontSize: 13,
  color: tokens.texto,
  margin: 0,
  lineHeight: '1.4',
} as CSSProperties;

// --- Componente principal ----------------------------------------------------
export function RegenerarTarefa() {
  const { id } = useParams<{ id: string }>();
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState<{ id: string; taskId: string; status: string; startedAt: string; creditConsumed: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleRegenerar = async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const data = await apiService.regenerarTarefa(id);
      setSuccess({
        id: data.id,
        taskId: data.taskId,
        status: data.status,
        startedAt: data.startedAt,
        creditConsumed: data.creditConsumed,
      });
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      if (apiErr.status === 403) {
        setError('Você não tem permissão para regenerar esta tarefa.');
      } else if (apiErr.status === 400) {
        const msg = apiErr.message.toLowerCase();
        if (msg.includes('saldo insuficiente')) {
          setError('Saldo insuficiente para iniciar a regeneração. Adicione créditos e tente novamente.');
        } else if (msg.includes('não há resultado rejeitado')) {
          setError('Não há resultado rejeitado para esta tarefa. Não é possível regenerar.');
        } else {
          setError(apiErr.message || 'Não foi possível regenerar a tarefa. Tente novamente.');
        }
      } else {
        setError('Não foi possível regenerar a tarefa. Tente novamente.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <section style={pageStyle}>
      <div style={containerStyle}>
        <div style={columnsStyle}>
          {/* Coluna esquerda: conteúdo da regeneração */}
          <section style={leftColumnStyle}>
            <button
              type="button"
              onClick={() => void 0}
              style={backLinkStyle}
            >
              <span style={{ width: 8.4, height: 8.4, flexShrink: 0 }} aria-hidden="true">
                ←
              </span>
              Voltar ao Workspace
            </button>

            <h1 role="heading" style={sectionTitleStyle}>
              Regenerar Tarefa
            </h1>
            <p style={sectionDescriptionStyle}>
              Solicite uma nova Tentativa de execução para a Tarefa selecionada,
              gerando um novo Resultado sem alterar o Plano de Tarefas.
            </p>

            <div style={taskCardStyle} data-testid="task-card">
              <div style={taskHeaderStyle}>
                <p style={taskNumberTitleStyle}>
                  Tarefa {id ?? '—'}
                </p>
              </div>

              <div style={actionsRowStyle}>
                <button
                  type="button"
                  role="button"
                  data-testid="btn-solicitar-regeneracao"
                  disabled={loading || success !== null || error !== null}
                  onClick={handleRegenerar}
                  style={actionButtonStyle(tokens.primaria, '#FFFFFF', '16px 8px')}
                >
                  <span style={{ width: 16, height: 16, flexShrink: 0 }} aria-hidden="true">
                    🔄
                  </span>
                  {loading ? 'Solicitando…' : 'Solicitar Regeneração (1 Crédito)'}
                </button>
              </div>

              {success && (
                <div
                  data-testid="msg-sucesso"
                  style={messageBoxStyle('rgba(22, 163, 74, 0.08)', 'rgba(22, 163, 74, 0.2)', tokens.sucesso)}
                >
                  <p style={{ margin: 0, fontFamily: tokens.font, fontSize: 12, color: tokens.sucesso }}>
                    Nova Tentativa de execução iniciada para a Tarefa {success.taskId}.
                    Crédito consumido: {success.creditConsumed}.
                  </p>
                </div>
              )}

              {error && (
                <div
                  data-testid="msg-erro"
                  role="alert"
                  style={messageBoxStyle('rgba(220, 38, 38, 0.08)', 'rgba(220, 38, 38, 0.2)', tokens.perigo)}
                >
                  <p style={{ margin: 0, fontFamily: tokens.font, fontSize: 12, color: tokens.perigo }}>
                    {error}
                  </p>
                </div>
              )}
            </div>
          </section>

          {/* Coluna direita: Política de Créditos */}
          <section style={rightColumnStyle}>
            <div style={panelCardStyle}>
              <p style={panelTitleStyle}>Política de Créditos</p>
              <div style={panelItemStyle}>
                <span style={panelIconStyle} aria-hidden="true">
                  ⚡
                </span>
                <p style={panelTextStyle}>
                  Cada Tentativa iniciada consome 1 Crédito.
                </p>
              </div>
              <div style={panelItemStyle}>
                <span style={panelIconStyle} aria-hidden="true">
                  ⚠️
                </span>
                <p style={panelTextStyle}>
                  Se uma Tentativa terminar sem Resultado por falha atribuível ao
                  Macro2PR, o Crédito é devolvido.
                </p>
              </div>
              <div style={panelItemStyle}>
                <span style={panelIconStyle} aria-hidden="true">
                  ⚠️
                </span>
                <p style={panelTextStyle}>
                  Se houver Resultado, o Crédito permanece consumido mesmo que ele
                  seja posteriormente rejeitado.
                </p>
              </div>
              <div style={panelItemStyle}>
                <span style={panelIconStyle} aria-hidden="true">
                  ⚡
                </span>
                <p style={panelTextStyle}>
                  Regenerar cria uma nova Tentativa e consome outro Crédito.
                </p>
              </div>
              <div style={panelItemStyle}>
                <span style={panelIconStyle} aria-hidden="true">
                  ✅
                </span>
                <p style={panelTextStyle}>
                  Gerar ou rejeitar um Plano não consome Crédito.
                </p>
              </div>
            </div>
          </section>
        </div>
      </div>
    </section>
  );
}
