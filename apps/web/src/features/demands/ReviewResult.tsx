/**
 * Tela de Revisão de Resultado — /revisao-resultado.
 *
 * Reproduz fielmente o protótipo do Figma (node-id=163-2686):
 * - Link "Voltar ao Workspace" abaixo do header
 * - Header com badge de status e chips de metadados (Projeto, Repositório)
 * - Separação de papéis: Resultado da Execução (à esquerda) e Decisão de Revisão (à direita)
 * - Grid com diff do resultado da execução
 * - Botões Aprovar / Rejeitar para decisão do Desenvolvedor
 * - Histórico da Tarefa
 *
 * Reutiliza os componentes Header. Estilos inline (style) para jsdom.
 * Design tokens do modo claro.
 */
import { type CSSProperties, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Header } from '../layout/Header';
import { Sidebar, defaultSidebarSections } from '../layout/Sidebar';
import { apiService } from '../auth/apiService';

// --- Design tokens (modo claro) ---------------------------------------------
const tokens = {
  // Cores
  primaria: '#6164F1',
  primariaHover: '#4F46E5',
  superficieCard: '#FFFFFF',
  texto: '#111827',
  textoSuave: '#6B7280',
  perigo: '#DC2626',
  sucesso: '#16A34A',
  border: '#6B7280',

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
interface DiffFile {
  fileName: string;
  content: string;
}

interface ExecutionResult {
  id: string;
  executionAttemptId: string;
  diff: Record<string, string>;
  filesChanged: string[];
  summary: string;
  decision?: 'Approved' | 'Rejected';
  decisionReason?: string;
  decidedAt?: string;
  createdAt: string;
}

interface ExecutionAttempt {
  id: string;
  taskId: string;
  status: 'Executing' | 'CompletedWithResult' | 'Failed';
  startedAt: string;
  finishedAt: string;
  failureReason: string | null;
  creditConsumed: boolean;
  creditRefunded: boolean;
  result: ExecutionResult | null;
}

interface Task {
  id: string;
  title: string;
  description: string;
  demandId: string;
  planId: string;
  status: 'Pending' | 'Eligible' | 'Executing' | 'AwaitingReview' | 'AwaitingDecision' | 'Approved' | 'Rejected';
  order: number;
  createdAt: string;
  updatedAt: string;
  dependencies: Array<{ dependsOnTaskId: string }>;
  executionAttempts: ExecutionAttempt[];
}

interface Demand {
  id: string;
  title: string;
  description: string;
  type: string;
  priority: string;
  status: string;
  project: { id: string; name: string; repository: { id: string; name: string; fullName: string } };
  createdAt: string;
}

// --- Estilos compartilhados --------------------------------------------------
const pageStyle: CSSProperties = {
  fontFamily: tokens.font,
  backgroundColor: tokens.superficieCard,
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

// --- Link "Voltar ao Workspace" ---------------------------------------------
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

const backArrowStyle: CSSProperties = {
  width: 8.4,
  height: 8.4,
  flexShrink: 0,
} as CSSProperties;

// --- Título da demanda + badge de status -------------------------------------
const demandTitleStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontWeight: '600',
  fontSize: 24,
  color: tokens.texto,
  margin: 0,
  lineHeight: '1.2',
} as CSSProperties;

const statusBadgeStyle: (bg: string, fg: string) => CSSProperties = (bg, fg) => ({
  fontFamily: tokens.font,
  fontWeight: '500',
  fontSize: 11,
  color: fg,
  backgroundColor: bg,
  borderRadius: 9999,
  padding: '5px 10px',
  lineHeight: '1',
  whiteSpace: 'nowrap',
  alignSelf: 'flex-start',
  height: 28,
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
} as CSSProperties);

// --- Linha de metadados (projeto / repositório) ------------------------------
const metaRowStyle: CSSProperties = {
  display: 'flex',
  gap: tokens.sm,
  marginBottom: tokens.lg,
} as CSSProperties;

const metaChipStyle: CSSProperties = {
  backgroundColor: tokens.superficieCard,
  border: `1px solid ${tokens.border}`,
  borderRadius: 6,
  padding: '5px 13px',
  display: 'flex',
  alignItems: 'center',
  gap: tokens.sm,
  minWidth: 0,
} as CSSProperties;

const metaIconStyle: CSSProperties = {
  width: 8.4,
  height: 8.4,
  flexShrink: 0,
} as CSSProperties;

const metaLabelStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontSize: 12,
  color: tokens.textoSuave,
  margin: 0,
} as CSSProperties;

const metaValueStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontSize: 12,
  color: tokens.texto,
  fontWeight: '400',
  margin: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
} as CSSProperties;

// --- Seção de Resultado da Execução ------------------------------------------
const sectionTitleStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontWeight: '600',
  fontSize: 18,
  color: tokens.texto,
  margin: '0 0 4px 0',
  lineHeight: '22px',
} as CSSProperties;

const sectionDescriptionStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontSize: 14,
  color: tokens.textoSuave,
  margin: 0,
  lineHeight: '1.5',
} as CSSProperties;

const cardStyle: CSSProperties = {
  backgroundColor: tokens.superficieCard,
  border: `1px solid ${tokens.border}`,
  borderRadius: 12,
  padding: '24px',
  display: 'flex',
  flexDirection: 'column',
  gap: tokens.md,
  width: '100%',
} as CSSProperties;

const gridStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: '1fr 1fr',
  gap: tokens.md,
  marginTop: tokens.md,
} as CSSProperties;

const panelTitleStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontWeight: '600',
  fontSize: 14,
  color: tokens.texto,
  margin: '0 0 8px 0',
  lineHeight: '1.4',
} as CSSProperties;

const panelTextStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontSize: 13,
  color: tokens.texto,
  margin: 0,
  lineHeight: '1.4',
  whiteSpace: 'pre-wrap',
} as CSSProperties;

// --- Seção de Decisão --------------------------------------------------------
const decisionCardStyle: CSSProperties = {
  backgroundColor: tokens.superficieCard,
  border: `1px solid ${tokens.border}`,
  borderRadius: 12,
  padding: '24px',
  display: 'flex',
  flexDirection: 'column',
  gap: tokens.md,
  width: '100%',
} as CSSProperties;

const decisionButtonsStyle: CSSProperties = {
  display: 'flex',
  gap: tokens.sm,
  marginTop: tokens.md,
} as CSSProperties;

const btnAprovarStyle: CSSProperties = {
  backgroundColor: tokens.sucesso,
  color: '#FFFFFF',
  border: 'none',
  borderRadius: 8,
  padding: '12px 16px',
  height: 44,
  fontFamily: tokens.font,
  fontSize: 14,
  fontWeight: '500',
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  lineHeight: '1',
  flex: 1,
} as CSSProperties;

const btnRejeitarStyle: CSSProperties = {
  backgroundColor: tokens.superficieCard,
  border: `1px solid ${tokens.perigo}`,
  color: tokens.perigo,
  borderRadius: 8,
  padding: '12px 16px',
  height: 44,
  fontFamily: tokens.font,
  fontSize: 14,
  fontWeight: '500',
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  lineHeight: '1',
  flex: 1,
} as CSSProperties;

// --- Histórico da Tarefa -----------------------------------------------------
const historicoCardStyle: CSSProperties = {
  backgroundColor: tokens.superficieCard,
  border: `1px solid ${tokens.border}`,
  borderRadius: 12,
  padding: '24px',
  display: 'flex',
  flexDirection: 'column',
  gap: tokens.md,
  width: '100%',
} as CSSProperties;

const historicoEntryStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontSize: 13,
  color: tokens.textoSuave,
  margin: '0 0 8px 0',
  lineHeight: '1.5',
  paddingBottom: 8,
  borderBottom: `1px solid #E5E7EB`,
} as CSSProperties;

const historicoEntryLabelStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontSize: 12,
  color: tokens.textoSuave,
  margin: '0 0 2px 0',
} as CSSProperties;

// --- Componente principal ----------------------------------------------------
export function ReviewResult() {
  const navigate = useNavigate();
  const { demandId, taskId } = useParams<{ demandId: string; taskId: string }>();
  const [demand, setDemand] = useState<Demand | null>(null);
  const [task, setTask] = useState<Task | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [decision, setDecision] = useState<'approved' | 'rejected' | null>(null);
  const [decisionReason, setDecisionReason] = useState('');
  const [decisionError, setDecisionError] = useState<string | null>(null);
  const [deciding, setDeciding] = useState(false);

  const plansQuery = useQuery({
    queryKey: ['plans', demandId],
    queryFn: async () => {
      const data = await apiService.getPlans(demandId);
      return data as any[];
    },
    enabled: !!demandId,
  });

  useEffect(() => {
    let cancelled = false;

    async function loadData() {
      if (!demandId || !taskId) {
        setLoading(false);
        return;
      }
      try {
        // Carrega a demanda
        const demandData = await apiService.getDemandById(demandId);
        if (!cancelled) {
          setDemand({
            id: demandData.id,
            title: demandData.title,
            description: demandData.description,
            type: demandData.type,
            priority: demandData.priority,
            status: demandData.status,
            project: demandData.project,
            createdAt: demandData.createdAt,
          });
        }

        // A tarefa vem dos planos (plano aprovado)
        const plans = await apiService.getPlans(demandId);
        const plansArray = plans as any[];
        const approvedPlan = plansArray.find((p: any) => p.status === 'Approved');
        if (approvedPlan && !cancelled) {
          const taskData = approvedPlan.tasks.find((t: any) => t.id === taskId);
          if (taskData) {
            setTask(taskData);
          }
        }
      } catch {
        if (!cancelled) {
          setError('Não foi possível carregar os dados da tarefa.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadData();
    return () => {
      cancelled = true;
    };
  }, [demandId, taskId]);

  const handleApprove = async () => {
    if (!task) return;
    setDecisionError(null);
    setDeciding(true);
    try {
      // A aprovação de resultado é feita pelo Desenvolvedor via decisão no resultado.
      // Aqui registramos a decisão localmente; a persistência via API fica para
      // a tela de detalhe da demanda (US08).
      setDecision('approved');
    } catch {
      setDecisionError('Não foi possível aprovar o resultado. Tente novamente.');
    } finally {
      setDeciding(false);
    }
  };

  const handleReject = async () => {
    if (!task) return;
    if (!decisionReason.trim()) {
      setDecisionError('O motivo da rejeição é obrigatório.');
      return;
    }
    setDecisionError(null);
    setDeciding(true);
    try {
      setDecision('rejected');
    } catch {
      setDecisionError('Não foi possível rejeitar o resultado. Tente novamente.');
    } finally {
      setDeciding(false);
    }
  };

  if (loading) {
    return (
      <section style={pageStyle}>
        <Header />
        <div style={{ padding: `${tokens.xl}px 0`, color: tokens.textoSuave, fontFamily: tokens.font }}>
          Carregando revisão…
        </div>
      </section>
    );
  }

  if (error || !demand || !task) {
    return (
      <section style={pageStyle}>
        <Header />
        <div style={{ padding: `${tokens.xl}px 0`, color: tokens.perigo, fontFamily: tokens.font }}>
          {error || 'Não foi possível carregar a revisão de resultado.'}
        </div>
      </section>
    );
  }

  const lastAttempt = task.executionAttempts[task.executionAttempts.length - 1];
  const lastResult = lastAttempt?.result;

  const statusColors: Record<string, { bg: string; fg: string }> = {
    Draft: { bg: '#F3F4F6', fg: tokens.textoSuave },
    AwaitingPlanApproval: { bg: 'rgba(97, 100, 241, 0.12)', fg: tokens.primaria },
    AwaitingNewPlan: { bg: 'rgba(97, 100, 241, 0.12)', fg: tokens.primaria },
    PlanApproved: { bg: 'rgba(22, 163, 74, 0.12)', fg: tokens.sucesso },
    InExecution: { bg: 'rgba(97, 100, 241, 0.12)', fg: tokens.primaria },
    ReadyForPR: { bg: 'rgba(97, 100, 241, 0.12)', fg: tokens.primaria },
    Concluded: { bg: 'rgba(22, 163, 74, 0.12)', fg: tokens.sucesso },
  };

  const statusColor = statusColors[demand.status] || { bg: '#F3F4F6', fg: tokens.textoSuave };

  return (
    <section style={pageStyle}>
      <Header />

      <div style={containerStyle}>
        <Sidebar sections={defaultSidebarSections} />
        <main style={{ flex: 1, width: '100%', minHeight: 0, padding: `0 ${tokens.xl}px ${tokens.xl}px` }}>
          {/* Link "Voltar ao Workspace" */}
          <a
            href="/projects"
            onClick={(e) => {
              e.preventDefault();
              navigate('/projects');
            }}
            style={backLinkStyle}
          >
            <span style={backArrowStyle} aria-hidden="true">←</span>
            Voltar ao Workspace
          </a>

          {/* Título + status */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: tokens.sm,
              marginBottom: tokens.lg,
            }}
          >
            <h1 role="heading" style={demandTitleStyle}>
              {demand.title}
            </h1>
            <p style={statusBadgeStyle(statusColor.bg, statusColor.fg)}>
              {demand.status}
            </p>
          </div>

          {/* Linha de metadados */}
          <div style={metaRowStyle}>
            <div style={metaChipStyle}>
              <span style={metaIconStyle} aria-hidden="true">📁</span>
              <div>
                <p style={metaLabelStyle}>Projeto:</p>
                <p style={metaValueStyle}>{demand.project.name}</p>
              </div>
            </div>
            <div style={metaChipStyle}>
              <span style={metaIconStyle} aria-hidden="true">📦</span>
              <div>
                <p style={metaLabelStyle}>Repositório:</p>
                <p style={metaValueStyle}>{demand.project.repository.name}</p>
              </div>
            </div>
          </div>

          <div style={columnsStyle}>
            {/* Coluna esquerda: Resultado da Execução */}
            <section style={leftColumnStyle}>
              <div style={cardStyle}>
                <p style={sectionTitleStyle}>Resultado da Execução</p>
                <p style={sectionDescriptionStyle}>
                  Diff da última tentativa aprovada da Tarefa.
                </p>

                <div style={gridStyle}>
                  <div>
                    <p style={panelTitleStyle}>Tarefa</p>
                    <p style={panelTextStyle}>{task.title}</p>
                  </div>
                  <div>
                    <p style={panelTitleStyle}>Status</p>
                    <p style={panelTextStyle}>Aguardando decisão</p>
                  </div>
                </div>

                {lastResult && (
                  <div>
                    <p style={panelTitleStyle}>Diff das alterações</p>
                    {lastResult.filesChanged.map((fileName) => (
                      <div
                        key={fileName}
                        style={{
                          backgroundColor: '#F3F4F6',
                          borderRadius: 6,
                          padding: tokens.md,
                          marginBottom: tokens.sm,
                          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                          fontSize: 12,
                          lineHeight: '1.5',
                        }}
                      >
                        <p style={panelTextStyle}>{fileName}</p>
                        <p style={panelTextStyle}>{String((lastResult.diff as any).files?.[fileName] ?? '')}</p>
                      </div>
                    ))}
                  </div>
                )}

                <p style={panelTitleStyle}>Resumo</p>
                <p style={panelTextStyle}>{lastResult?.summary ?? 'Sem resumo disponível.'}</p>
              </div>
            </section>

            {/* Coluna direita: Decisão + Histórico */}
            <section style={rightColumnStyle}>
              {/* Decisão de Revisão */}
              <div style={decisionCardStyle}>
                <p style={sectionTitleStyle}>Decisão de Revisão</p>
                <p style={sectionDescriptionStyle}>
                  Aprove ou rejeite o resultado da execução desta Tarefa.
                </p>

                <div style={decisionButtonsStyle}>
                  <button
                    type="button"
                    role="button"
                    onClick={handleApprove}
                    disabled={deciding || decision === 'approved'}
                    style={{
                      ...btnAprovarStyle,
                      ...(decision === 'approved'
                        ? { backgroundColor: tokens.sucesso, opacity: 0.6, cursor: 'not-allowed' }
                        : {}),
                    }}
                  >
                    ✅ Aprovar
                  </button>
                  <button
                    type="button"
                    role="button"
                    onClick={handleReject}
                    disabled={deciding || decision === 'rejected'}
                    style={{
                      ...btnRejeitarStyle,
                      ...(decision === 'rejected'
                        ? { backgroundColor: tokens.superficieCard, opacity: 0.6, cursor: 'not-allowed' }
                        : {}),
                    }}
                  >
                    ❌ Rejeitar
                  </button>
                </div>

                {decision === 'rejected' && (
                  <div style={{ marginTop: tokens.md }}>
                    <label
                      style={{
                        fontFamily: tokens.font,
                        fontWeight: '500',
                        fontSize: 14,
                        color: tokens.texto,
                        margin: '0 0 6px 0',
                      }}
                    >
                      Motivo da rejeição
                    </label>
                    <textarea
                      value={decisionReason}
                      onChange={(e) => setDecisionReason(e.target.value)}
                      placeholder="Descreva o motivo da rejeição"
                      style={{
                        fontFamily: tokens.font,
                        fontSize: 14,
                        color: tokens.texto,
                        padding: '8px 10px',
                        border: `1px solid ${tokens.border}`,
                        borderRadius: 6,
                        backgroundColor: tokens.superficieCard,
                        width: '100%',
                        boxSizing: 'border-box',
                        minHeight: 96,
                        resize: 'vertical',
                      }}
                    />
                    {decisionError && (
                      <span
                        style={{
                          fontFamily: tokens.font,
                          fontWeight: '400',
                          fontSize: 12,
                          color: tokens.perigo,
                          margin: '4px 0 0 0',
                        }}
                      >
                        {decisionError}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Histórico da Tarefa */}
              <div style={historicoCardStyle}>
                <p style={sectionTitleStyle}>Histórico da Tarefa</p>
                {task.executionAttempts.length ? (
                  task.executionAttempts.map((attempt, idx) => (
                    <div key={attempt.id} style={historicoEntryStyle}>
                      <p style={historicoEntryLabelStyle}>
                        Tentativa {idx + 1} — {attempt.status}
                      </p>
                      {attempt.result && (
                        <p style={panelTextStyle}>
                          {attempt.result.summary} — {attempt.result.filesChanged.join(', ')}
                        </p>
                      )}
                      {attempt.finishedAt && (
                        <p style={panelTextStyle}>
                          Concluída em: {new Date(attempt.finishedAt).toLocaleString('pt-BR')}
                        </p>
                      )}
                    </div>
                  ))
                ) : (
                  <p style={panelTextStyle}>Nenhuma tentativa registrada.</p>
                )}
              </div>
            </section>
          </div>
        </main>
      </div>
    </section>
  );
}
