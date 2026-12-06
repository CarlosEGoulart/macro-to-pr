/**
 * Tela de detalhe de Demanda — /demands.
 *
 * Reproduz fielmente o protótipo do Figma (node-id=2-8107):
 * - Link "Voltar ao Workspace" abaixo do header (não dentro dele)
 * - Título da demanda com badge de status variável por status
 * - Linha de metadados: Projeto e Repositório em chips lado a lado
 * - Tabs Plano / Tarefas / Pull Request com ícones e badge de contagem
 * - Seção de Tarefas com cards, tentativas, decisões e ações
 * - Painel lateral "Política de Créditos"
 *
 * Reutiliza os componentes Header e Sidebar. Estilos inline (style) para jsdom.
 * Design tokens do modo claro.
 */
import { type CSSProperties, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Header } from '../layout/Header';
import { Sidebar, defaultSidebarSections } from '../layout/Sidebar';
import { apiService, ApiError } from '../auth/apiService';

// --- Design tokens (modo claro) ---------------------------------------------
const tokens = {
  // Cores
  primaria: '#6164F1',
  primariaHover: '#4F46E5',
  superficieCard: '#FFFFFF',
  superficieSidebar: '#F9FAFB',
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
interface TaskAttemptResult {
  label: string;
  status: 'approved' | 'rejected' | 'pending';
}

interface DemandTask {
  number: number;
  title: string;
  status: 'Aprovada' | 'Rejeitada' | 'Pendente';
  attemptsCount: number;
  attempts: TaskAttemptResult[];
  message?: string;
  creditsConsumed?: number;
  canViewResult?: boolean;
  canRetry?: boolean;
  dependsOn?: string;
  canStartExecution?: boolean;
}

// Resposta crua da API (GET /demands/:id), envolta em { data } pelo interceptor.
interface DemandApi {
  id: string;
  title: string;
  description: string;
  type: string;
  priority: string;
  status: string;
  project: { id: string; name: string; repository: { id: string; name: string } };
  createdAt: string;
}

// Visão de exibição da demanda, achatando projeto/repositório para os metadados.
interface DemandView {
  id: string;
  title: string;
  description: string;
  type: string;
  priority: string;
  status: string;
  projectName: string;
  repositoryName: string;
  taskCount: number;
  createdAt: string;
  githubPrNumber: number | null;
  githubPrUrl: string | null;
  prFailureReason: string | null;
  tasks: DemandTask[];
}

// Resposta da API (GET /demands/:id/plans), envolta em { data } pelo interceptor.
interface TaskPlanApi {
  id: string;
  demandId: string;
  status: 'Generated' | 'Approved' | 'Rejected';
  rejectionReason?: string | null;
  createdAt: string;
  tasks: Array<{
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
  }>;
}

// --- Labels -----------------------------------------------------------------
const typeLabels: Record<string, string> = {
  feature: 'Nova funcionalidade',
  bug: 'Correção de bug',
  refactor: 'Refatoração',
};

const priorityLabels: Record<string, string> = {
  low: 'Baixa',
  medium: 'Média',
  high: 'Alta',
};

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

// --- Link "Voltar ao Workspace" (abaixo do header, não dentro) --------------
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

const pulseDotStyle: CSSProperties = {
  width: 6,
  height: 6,
  borderRadius: '50%',
  backgroundColor: tokens.primaria,
  animation: 'pulse 2s infinite',
} as CSSProperties;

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

// --- Tabs --------------------------------------------------------------------
const tabsContainerStyle: CSSProperties = {
  display: 'flex',
  gap: tokens.xl,
  borderBottom: `1px solid ${tokens.border}`,
  paddingBottom: tokens.xs,
  marginBottom: tokens.xl,
} as CSSProperties;

const tabStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontSize: 14,
  color: tokens.textoSuave,
  margin: 0,
  paddingBottom: tokens.sm,
  borderBottom: `2px solid transparent`,
  cursor: 'pointer',
  whiteSpace: 'nowrap',
} as CSSProperties;

const tabActiveStyle: CSSProperties = {
  ...tabStyle,
  color: tokens.texto,
  fontWeight: '600',
  borderBottom: `2px solid ${tokens.primaria}`,
  paddingBottom: tokens.xs - 2, // pb-14px vs pb-12px
} as CSSProperties;

const tabBadgeStyle: CSSProperties = {
  backgroundColor: 'rgba(97, 100, 241, 0.1)',
  borderRadius: 9999,
  padding: '0 8px',
  color: tokens.primaria,
  fontSize: 12,
  fontWeight: '400',
  marginLeft: 6,
  whiteSpace: 'nowrap',
} as CSSProperties;

// --- Seção de Tarefas --------------------------------------------------------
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

const taskAttemptsStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontSize: 12,
  color: tokens.textoSuave,
  margin: 0,
  display: 'flex',
  alignItems: 'center',
  gap: 4,
} as CSSProperties;

const taskDividerStyle: CSSProperties = {
  height: 1,
  backgroundColor: '#E5E7EB',
  width: '100%',
  margin: '13px 0',
} as CSSProperties;

const taskFieldRowStyle: CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  gap: tokens.sm,
  marginBottom: 13,
} as CSSProperties;

const taskFieldLabelStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontSize: 12,
  color: tokens.textoSuave,
  margin: 0,
} as CSSProperties;

const taskFieldValueStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontSize: 12,
  color: tokens.texto,
  margin: 0,
} as CSSProperties;

const messageBoxStyle: (bg: string, border: string, fg: string) => CSSProperties = (
  bg,
  border,
  fg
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

const actionButtonStyle: (bg: string, fg: string, padding?: string) => CSSProperties = (
  bg,
  fg,
  padding = '8px 13px'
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
} as CSSProperties);

const borderButtonStyle: CSSProperties = {
  border: `1px solid ${tokens.primaria}`,
  color: tokens.primaria,
  backgroundColor: '#FFFFFF',
  borderRadius: 6,
  padding: '12px 13px',
  fontFamily: tokens.font,
  fontSize: 12,
  fontWeight: '400',
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
  lineHeight: '1',
} as CSSProperties;

const actionsRowStyle: CSSProperties = {
  display: 'flex',
  gap: tokens.sm,
  marginTop: 13,
} as CSSProperties;

// --- Estilos da aba Plano (Figma node 80:467, modo claro) -------------------
const planoTabHeaderStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: tokens.sm,
  marginBottom: tokens.xl,
} as CSSProperties;

const planoTabTitleStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontWeight: '600',
  fontSize: 24,
  color: tokens.texto,
  margin: 0,
  lineHeight: '1.2',
} as CSSProperties;

const planoTabSubtitleStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontSize: 16,
  color: tokens.textoSuave,
  margin: 0,
  lineHeight: '1.5',
} as CSSProperties;

const planoCardStyle: CSSProperties = {
  backgroundColor: tokens.superficieCard,
  border: `1px solid rgba(107, 114, 128, 0.25)`,
  borderRadius: 12,
  padding: '24px',
  display: 'flex',
  flexDirection: 'column',
  gap: tokens.xl,
  width: '100%',
} as CSSProperties;

const planoCardHeaderStyle: CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'flex-start',
  gap: tokens.md,
} as CSSProperties;

const planoNumberStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontWeight: '600',
  fontSize: 18,
  color: tokens.texto,
  margin: 0,
} as CSSProperties;

const planoSubtitleStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontSize: 12,
  color: tokens.textoSuave,
  margin: 0,
} as CSSProperties;

const statusBadgeStylePlan: (bg: string, fg: string) => CSSProperties = (bg, fg) => ({
  fontFamily: tokens.font,
  fontWeight: '500',
  fontSize: 11,
  color: fg,
  backgroundColor: bg,
  borderRadius: 9999,
  padding: '4px 8px',
  lineHeight: '1',
  whiteSpace: 'nowrap',
  display: 'inline-flex',
  alignItems: 'center',
} as CSSProperties);

const depSectionTitleStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontWeight: '600',
  fontSize: 18,
  color: tokens.texto,
  margin: '0 0 12px 0',
} as CSSProperties;

const taskCardPlanStyle: CSSProperties = {
  backgroundColor: tokens.superficieCard,
  border: `1px solid rgba(107, 114, 128, 0.25)`,
  borderRadius: 12,
  padding: '16px',
  display: 'flex',
  flexDirection: 'column',
  gap: tokens.xs,
  width: '100%',
} as CSSProperties;

const taskRowPlanStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'flex-start',
  gap: tokens.sm,
} as CSSProperties;

const taskBadgePlanStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontWeight: '500',
  fontSize: 12,
  color: tokens.primaria,
  backgroundColor: 'rgba(97, 100, 241, 0.1)',
  borderRadius: 9999,
  padding: '4px 8px',
  lineHeight: '1',
  whiteSpace: 'nowrap',
  display: 'inline-flex',
  alignItems: 'center',
  flexShrink: 0,
  marginTop: 1,
} as CSSProperties;

const taskTitlePlanStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontWeight: '600',
  fontSize: 14,
  color: tokens.texto,
  margin: 0,
  lineHeight: '1.4',
} as CSSProperties;

const taskDepLineStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontSize: 12,
  color: tokens.textoSuave,
  margin: 0,
  lineHeight: '1.4',
} as CSSProperties;

const historicoTitleStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontWeight: '600',
  fontSize: 14,
  color: tokens.texto,
  margin: '0 0 8px 0',
} as CSSProperties;

const historicoEntryStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontSize: 12,
  color: tokens.textoSuave,
  margin: '0 0 6px 0',
  lineHeight: '1.4',
} as CSSProperties;

const acoesPlanoStyle: CSSProperties = {
  display: 'flex',
  justifyContent: 'flex-end',
  gap: tokens.sm,
  marginTop: tokens.xl,
} as CSSProperties;

const btnRejeitarPlanoStyle: CSSProperties = {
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
} as CSSProperties;

const btnAprovarPlanoStyle: CSSProperties = {
  backgroundColor: tokens.primaria,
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
} as CSSProperties;

const modalOverlayStyle: CSSProperties = {
  position: 'fixed',
  top: 0,
  left: 0,
  width: '100vw',
  height: '100vh',
  backgroundColor: 'rgba(0, 0, 0, 0.5)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 50,
} as CSSProperties;

const modalCardStyle: CSSProperties = {
  backgroundColor: tokens.superficieCard,
  borderRadius: 12,
  padding: tokens['2xl'],
  width: 480,
  boxSizing: 'border-box',
  display: 'flex',
  flexDirection: 'column',
  gap: tokens.lg,
} as CSSProperties;

const modalCloseStyle: CSSProperties = {
  position: 'absolute',
  top: tokens.xl,
  right: tokens.xl,
  backgroundColor: 'transparent',
  border: 'none',
  fontSize: 24,
  color: tokens.textoSuave,
  cursor: 'pointer',
  lineHeight: 1,
} as CSSProperties;

const modalCancelStyle: CSSProperties = {
  backgroundColor: 'transparent',
  color: tokens.textoSuave,
  border: `1px solid ${tokens.border}`,
  borderRadius: 6,
  padding: '8px 14px',
  fontFamily: tokens.font,
  fontWeight: '500',
  fontSize: 14,
  cursor: 'pointer',
  marginLeft: tokens.sm,
} as CSSProperties;

const textareaStyle: CSSProperties = {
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
} as CSSProperties;

// --- Componente PlanoTab ------------------------------------------------------
interface PlanoTabProps {
  demand: DemandView;
  plans: TaskPlanApi[];
  isLoading: boolean;
  error: unknown;
  rejectionModalOpen: boolean;
  rejectionReason: string;
  rejectionError: string | null;
  rejectingPlanId: string | null;
  onOpenRejectionModal: (planId: string) => void;
  onCloseRejectionModal: () => void;
  onChangeRejectionReason: (value: string) => void;
  onSubmitRejection: () => void;
  onApprovePlan: (planId: string) => void;
}

function PlanoTab({
  demand,
  plans,
  isLoading,
  error,
  rejectionModalOpen,
  rejectionReason,
  rejectionError,
  rejectingPlanId,
  onOpenRejectionModal,
  onCloseRejectionModal,
  onChangeRejectionReason,
  onSubmitRejection,
  onApprovePlan,
}: PlanoTabProps) {
  const latestPlan = plans.length > 0 ? plans[0] : null;
  const taskOrderById = new Map(latestPlan?.tasks.map((t) => [t.id, t.order]) ?? []);
  const planPodeSerDecidido = latestPlan?.status === 'Generated';

  if (isLoading) {
    return (
      <div style={{ padding: `${tokens.xl}px 0`, color: tokens.textoSuave, fontFamily: tokens.font }}>
        Carregando planos da demanda…
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ padding: `${tokens.xl}px 0`, color: tokens.perigo, fontFamily: tokens.font }}>
        Não foi possível carregar os planos da demanda.
      </div>
    );
  }

  const planoNumber = latestPlan ? `Plano #${plans.length}` : 'Plano #1';
  const statusLabel = latestPlan?.status === 'Generated' ? 'Gerado' : latestPlan?.status === 'Approved' ? 'Aprovado' : 'Rejeitado';

  return (
    <section style={{ fontFamily: tokens.font, color: tokens.texto }}>
      <div style={planoTabHeaderStyle}>
        <h2 role="heading" style={planoTabTitleStyle}>
          Plano de Tarefas
        </h2>
        <p style={planoTabSubtitleStyle}>
          Revise as Tarefas e suas dependências antes de autorizar a execução.
        </p>
      </div>

      <div style={planoCardStyle} data-testid="plan-card">
        <div style={planoCardHeaderStyle}>
          <div>
            <p role="heading" style={planoNumberStyle}>
              {planoNumber}
            </p>
            <p style={planoSubtitleStyle}>Gerado para a Demanda atual</p>
          </div>
          {latestPlan && (
            <p
              role="status"
              style={statusBadgeStylePlan('rgba(97, 100, 241, 0.1)', tokens.primaria)}
            >
              {statusLabel}
            </p>
          )}
        </div>

        <div>
          <p role="heading" style={depSectionTitleStyle}>
            Estrutura de Dependências
          </p>
          {latestPlan?.tasks.length ? (
            latestPlan.tasks.map((task) => (
              <div key={task.id} style={taskCardPlanStyle}>
                <div style={taskRowPlanStyle}>
                  <span style={taskBadgePlanStyle}>
                    {String(task.order).padStart(2, '0')}
                  </span>
                  <p style={taskTitlePlanStyle}>{task.title}</p>
                </div>
                <p style={taskDepLineStyle}>
                  {task.dependencies.length === 0
                    ? 'Sem dependências pendentes'
                    : `Depende de: Tarefa ${String(
                        task.dependencies
                          .map((d) => taskOrderById.get(d.dependsOnTaskId))
                          .filter(Boolean)
                          .sort((a, b) => a! - b!)[0]
                      ).padStart(2, '0')}`}
                </p>
              </div>
            ))
          ) : (
            <p style={taskDepLineStyle}>Nenhuma tarefa neste plano.</p>
          )}
        </div>

        <div>
          <p role="heading" style={historicoTitleStyle}>
            Histórico de Planos
          </p>
          {plans.length ? (
            plans.map((plan, idx) => {
              const statusTxt = plan.status === 'Generated' ? 'Gerado · aguardando sua decisão' : 'Rejeitado · motivo registrado';
              return (
                <p key={plan.id} style={historicoEntryStyle}>
                  Plano #{idx + 1} — {statusTxt}
                </p>
              );
            })
          ) : (
            <p style={historicoEntryStyle}>Nenhum plano gerado ainda.</p>
          )}
        </div>

        <div style={acoesPlanoStyle}>
          {latestPlan && planPodeSerDecidido && (
            <>
              <button
                type="button"
                role="button"
                data-testid="btn-reject-plan"
                onClick={() => onOpenRejectionModal(latestPlan.id)}
                style={btnRejeitarPlanoStyle}
              >
                <span style={{ width: 16, height: 16, flexShrink: 0 }} aria-hidden="true">
                  ❌
                </span>
                Rejeitar Plano
              </button>
              <button
                type="button"
                role="button"
                data-testid="btn-approve-plan"
                onClick={() => onApprovePlan(latestPlan.id)}
                style={btnAprovarPlanoStyle}
              >
                <span style={{ width: 16, height: 16, flexShrink: 0 }} aria-hidden="true">
                  ✅
                </span>
                Aprovar Plano
              </button>
            </>
          )}
          {!latestPlan && (
            <button
              type="button"
              role="button"
              data-testid="btn-generate-first-plan"
              onClick={() => void apiService.generatePlan(demand.id)}
              style={btnAprovarPlanoStyle}
            >
              <span style={{ width: 16, height: 16, flexShrink: 0 }} aria-hidden="true">
                ✨
              </span>
              Gerar primeiro plano
            </button>
          )}
        </div>
      </div>

      {/* Modal de motivo de rejeição (RN02: motivo obrigatório) */}
      {rejectionModalOpen && rejectingPlanId && (
        <section
          style={modalOverlayStyle}
          onClick={onCloseRejectionModal}
          role="dialog"
          aria-modal="true"
        >
          <button
            type="button"
            aria-label="Fechar modal"
            style={modalCloseStyle}
            onClick={onCloseRejectionModal}
          >
            ✕
          </button>
          <section style={modalCardStyle} onClick={(e: React.MouseEvent) => e.stopPropagation()}>
            <h2
              role="heading"
              style={{
                fontFamily: tokens.font,
                fontWeight: '700',
                fontSize: 24,
                color: tokens.texto,
                margin: '0 0 16px 0',
                lineHeight: '1.2',
              }}
            >
              Rejeitar Plano de Tarefas
            </h2>
            <p style={planoTabSubtitleStyle}>
              Informe o motivo da rejeição antes de confirmar.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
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
                data-testid="rejection-reason-input"
                value={rejectionReason}
                onChange={(e) => onChangeRejectionReason(e.target.value)}
                placeholder="Descreva o motivo da rejeição"
                style={textareaStyle}
              />
              {rejectionError && (
                <span
                  data-testid="rejection-error"
                  style={{
                    fontFamily: tokens.font,
                    fontWeight: '400',
                    fontSize: 12,
                    color: tokens.perigo,
                    margin: '4px 0 0 0',
                  }}
                >
                  {rejectionError}
                </span>
              )}
            </div>
            <div style={{ display: 'flex', gap: tokens.sm, marginTop: tokens.sm }}>
              <button
                type="button"
                role="button"
                data-testid="btn-confirm-rejection"
                disabled={rejectionError !== null}
                onClick={onSubmitRejection}
                style={{
                  ...btnAprovarPlanoStyle,
                  padding: '8px 16px',
                } as CSSProperties}
              >
                Rejeitar Plano
              </button>
              <button
                type="button"
                role="button"
                onClick={onCloseRejectionModal}
                style={modalCancelStyle as CSSProperties}
              >
                Cancelar
              </button>
            </div>
          </section>
        </section>
      )}

      {/* Botão de gerar novo plano quando a Demanda está em AwaitingNewPlan */}
      {demand.status === 'AwaitingNewPlan' && plans.length > 0 && (
        <div style={acoesPlanoStyle}>
          <button
            type="button"
            role="button"
            data-testid="btn-generate-new-plan"
            onClick={() => void apiService.generatePlan(demand.id)}
            style={btnAprovarPlanoStyle}
          >
            <span style={{ width: 16, height: 16, flexShrink: 0 }} aria-hidden="true">
              ✨
            </span>
            Gerar novo plano
          </button>
        </div>
      )}
    </section>
  );
}

// --- Painel lateral: Política de Créditos ------------------------------------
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
export function DemandDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [demand, setDemand] = useState<DemandView | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'plano' | 'tarefas' | 'pull-request'>('tarefas');
  const [tabFocusIndex, setTabFocusIndex] = useState(0);

  const tabs: Array<{ id: 'plano' | 'tarefas' | 'pull-request'; label: string }> = [
    { id: 'plano', label: 'Plano' },
    { id: 'tarefas', label: 'Tarefas' },
    { id: 'pull-request', label: 'Pull Request' },
  ];

  const handleTabKeyDown = (event: React.KeyboardEvent, index: number) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      setTabFocusIndex((index + 1) % tabs.length);
      setActiveTab(tabs[(index + 1) % tabs.length].id);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      const prev = (index - 1 + tabs.length) % tabs.length;
      setTabFocusIndex(prev);
      setActiveTab(tabs[prev].id);
    } else if (event.key === 'Home') {
      event.preventDefault();
      setTabFocusIndex(0);
      setActiveTab(tabs[0].id);
    } else if (event.key === 'End') {
      event.preventDefault();
      setTabFocusIndex(tabs.length - 1);
      setActiveTab(tabs[tabs.length - 1].id);
    }
  };
  const [rejectionModalOpen, setRejectionModalOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [rejectionError, setRejectionError] = useState<string | null>(null);
  const [rejectingPlanId, setRejectingPlanId] = useState<string | null>(null);

  // Estado da geração de PR final (US10 — CA1–CA6)
  const [generatingPr, setGeneratingPr] = useState(false);
  const [prGenerationError, setPrGenerationError] = useState<string | null>(null);
  const [prGenerationSuccess, setPrGenerationSuccess] = useState<{ githubPrNumber: number; githubPrUrl: string } | null>(null);

  const handleGeneratePrFinal = async () => {
    if (!id) return;
    setGeneratingPr(true);
    setPrGenerationError(null);
    setPrGenerationSuccess(null);
    try {
      const result = await apiService.generatePullRequestFinal(id);
      setGeneratingPr(false);
      setPrGenerationSuccess(result);
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setGeneratingPr(false);
      if (apiErr.status === 403) {
        setPrGenerationError('Você não tem permissão para gerar o PR desta demanda.');
      } else if (apiErr.status === 400 && apiErr.message?.includes('tarefas sem resultado')) {
        setPrGenerationError('Não é possível gerar o Pull Request: existem tarefas sem resultado de execução aprovado.');
      } else if (apiErr.status === 400) {
        setPrGenerationError('Não foi possível criar o Pull Request no Repositório associado. Tente novamente após resolver o impedimento.');
      } else {
        setPrGenerationError(apiErr.message || 'Não foi possível gerar o Pull Request. Tente novamente.');
      }
    }
  };

  const handleOpenRejectionModal = (planId: string) => {
    setRejectingPlanId(planId);
    setRejectionReason('');
    setRejectionError(null);
    setRejectionModalOpen(true);
  };

  const handleCloseRejectionModal = () => {
    setRejectionModalOpen(false);
    setRejectingPlanId(null);
    setRejectionReason('');
    setRejectionError(null);
  };

  const handleChangeRejectionReason = (value: string) => {
    setRejectionReason(value);
    if (rejectionError) setRejectionError(null);
  };

  const handleSubmitRejection = async () => {
    if (!rejectionReason.trim()) {
      setRejectionError('O motivo da rejeição é obrigatório.');
      return;
    }
    if (!rejectingPlanId) return;
    setRejectionError(null);
    try {
      await apiService.rejectPlan(rejectingPlanId, rejectionReason.trim());
      handleCloseRejectionModal();
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      if (apiErr.status === 403) {
        setRejectionError('Você não tem permissão para rejeitar este plano.');
      } else {
        setRejectionError('Não foi possível rejeitar o plano. Tente novamente.');
      }
    }
  };

  const handleApprovePlan = (planId: string) => {
    apiService.approvePlan(planId).catch((err: unknown) => {
      const apiErr = err as ApiError;
      if (apiErr.status === 403) {
        setRejectionError('Você não tem permissão para aprovar este plano.');
        setRejectingPlanId(planId);
        setRejectionModalOpen(true);
      } else {
        setRejectionError('Não foi possível aprovar o plano. Tente novamente.');
        setRejectingPlanId(planId);
        setRejectionModalOpen(true);
      }
    });
  };

  const plansQuery = useQuery({
    queryKey: ['plans', id],
    queryFn: async () => {
      const data = await apiService.getPlans(id!);
      return data as TaskPlanApi[];
    },
    enabled: !!demand?.id,
  });

  useEffect(() => {
    let cancelled = false;

    async function loadDemand() {
      if (!id) {
        setLoading(false);
        return;
      }
      try {
        const data = await apiService.getDemandById(id);
        if (!cancelled) {
          setDemand({
            id: data.id,
            title: data.title,
            description: data.description,
            type: data.type,
            priority: data.priority,
            status: data.status,
            projectName: data.project.name,
            repositoryName: data.project.repository.name,
            taskCount: 0,
            createdAt: data.createdAt,
            githubPrNumber: data.githubPrNumber ?? null,
            githubPrUrl: data.githubPrUrl ?? null,
            prFailureReason: data.prFailureReason ?? null,
            tasks: [],
          });
        }
      } catch {
        // Não exibimos tela de erro detalhada por escopo desta tarefa;
        // demand permanece null e a UI mostra estado vazio.
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadDemand();
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) {
    return (
      <section style={pageStyle}>
        <Header />
        <div style={{ padding: `${tokens.xl}px 0` }}>Carregando demanda…</div>
      </section>
    );
  }

  if (!demand) {
    return (
      <section style={pageStyle}>
        <Header />
        <div style={{ padding: `${tokens.xl}px 0` }}>Não foi possível carregar a demanda.</div>
      </section>
    );
  }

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
      {/* Header reutilizável (SEM "Voltar ao Workspace" aqui) */}
      <Header />

      <div style={containerStyle}>
        {/* Sidebar reutilizável */}
        <Sidebar sections={defaultSidebarSections} />

        <main style={{ flex: 1, width: '100%', minHeight: 0, padding: `0 ${tokens.xl}px ${tokens.xl}px` }}>
          <div style={columnsStyle}>
            {/* Coluna esquerda: conteúdo da demanda */}
            <section style={leftColumnStyle}>
              {/* Link "Voltar ao Workspace" — abaixo do header, não dentro */}
              <a
                href="/projects"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/projects');
                }}
                style={backLinkStyle}
              >
                <span style={backArrowStyle} aria-hidden="true">
                  ←
                </span>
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
                {demand.status === 'InExecution' ? (
                  <p
                    style={{
                      ...statusBadgeStyle(statusColor.bg, statusColor.fg),
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <span style={pulseDotStyle} aria-hidden="true"></span>
                    {demand.status}
                  </p>
                ) : (
                  <p style={statusBadgeStyle(statusColor.bg, statusColor.fg)}>
                    {demand.status}
                  </p>
                )}
              </div>

              {/* Linha de metadados: Projeto e Repositório */}
              <div style={metaRowStyle}>
                <div style={metaChipStyle}>
                  <span style={metaIconStyle} aria-hidden="true">
                    📁
                  </span>
                  <div>
                    <p style={metaLabelStyle}>Projeto:</p>
                    <p style={metaValueStyle}>{demand.projectName}</p>
                  </div>
                </div>
                <div style={metaChipStyle}>
                  <span style={metaIconStyle} aria-hidden="true">
                    📦
                  </span>
                  <div>
                    <p style={metaLabelStyle}>Repositório:</p>
                    <p style={metaValueStyle}>{demand.repositoryName}</p>
                  </div>
                </div>
              </div>

              {/* Tabs */}
              <div role="tablist" style={tabsContainerStyle} aria-label="Abas da Demanda">
                <button
                  role="tab"
                  id="tab-plano"
                  aria-controls="panel-plano"
                  aria-selected={activeTab === 'plano'}
                  tabIndex={tabFocusIndex === 0 ? 0 : -1}
                  onClick={() => {
                    setActiveTab('plano');
                    setTabFocusIndex(0);
                  }}
                  onKeyDown={(e) => handleTabKeyDown(e, 0)}
                  style={activeTab === 'plano' ? tabActiveStyle : tabStyle}
                >
                  Plano
                </button>
                <button
                  role="tab"
                  id="tab-tarefas"
                  aria-controls="panel-tarefas"
                  aria-selected={activeTab === 'tarefas'}
                  tabIndex={tabFocusIndex === 1 ? 0 : -1}
                  onClick={() => {
                    setActiveTab('tarefas');
                    setTabFocusIndex(1);
                  }}
                  onKeyDown={(e) => handleTabKeyDown(e, 1)}
                  style={activeTab === 'tarefas' ? tabActiveStyle : tabStyle}
                >
                  Tarefas
                  <span style={tabBadgeStyle}>{demand.taskCount}</span>
                </button>
                <button
                  role="tab"
                  id="tab-pull-request"
                  aria-controls="panel-pull-request"
                  aria-selected={activeTab === 'pull-request'}
                  tabIndex={tabFocusIndex === 2 ? 0 : -1}
                  onClick={() => {
                    setActiveTab('pull-request');
                    setTabFocusIndex(2);
                  }}
                  onKeyDown={(e) => handleTabKeyDown(e, 2)}
                  style={activeTab === 'pull-request' ? tabActiveStyle : tabStyle}
                >
                  Pull Request
                </button>
              </div>

              {/* Conteúdo da aba Plano */}
              {activeTab === 'plano' && (
                <section role="tabpanel" id="panel-plano" aria-labelledby="tab-plano">
                  <PlanoTab
                    demand={demand}
                    plans={plansQuery.data ?? []}
                    isLoading={plansQuery.isLoading}
                    error={plansQuery.error}
                    rejectionModalOpen={rejectionModalOpen}
                    rejectionReason={rejectionReason}
                    rejectionError={rejectionError}
                    rejectingPlanId={rejectingPlanId}
                    onOpenRejectionModal={handleOpenRejectionModal}
                    onCloseRejectionModal={handleCloseRejectionModal}
                    onChangeRejectionReason={handleChangeRejectionReason}
                    onSubmitRejection={handleSubmitRejection}
                    onApprovePlan={handleApprovePlan}
                  />
                </section>
              )}

              {/* Seção de Tarefas */}
              {activeTab === 'tarefas' && (
                <section role="tabpanel" id="panel-tarefas" aria-labelledby="tab-tarefas">
                <div style={{ display: 'flex', alignItems: 'baseline', gap: tokens.md, marginBottom: tokens.lg }}>
                  <h2 role="heading" style={sectionTitleStyle}>
                    Tarefas
                  </h2>
                  <p style={sectionDescriptionStyle}>
                    Acompanhe dependências, Tentativas e decisões de cada Tarefa.
                  </p>
                </div>

                {demand.tasks.map((task) => {
                  const lastAttempt = task.attempts[task.attempts.length - 1];
                  const lastResult = lastAttempt
                    ? lastAttempt.label
                    : task.status === 'Pendente'
                      ? 'Sem tentativas'
                      : 'Sem resultado';
                  const lastStatus = lastAttempt?.status ?? 'pending';

                  return (
                    <div key={`task-${task.number}`} style={taskCardStyle}>
                      <div style={taskHeaderStyle}>
                        <p style={taskNumberTitleStyle}>
                          Tarefa {task.number} — {task.title}
                        </p>
                        <p
                          style={{
                            ...statusBadgeStyle(
                              task.status === 'Aprovada'
                                ? 'rgba(22, 163, 74, 0.1)'
                                : task.status === 'Rejeitada'
                                  ? 'rgba(220, 38, 38, 0.08)'
                                  : '#F3F4F6',
                              task.status === 'Aprovada'
                                ? tokens.sucesso
                                : task.status === 'Rejeitada'
                                  ? tokens.perigo
                                  : tokens.textoSuave
                            ),
                            fontSize: 11,
                            height: 23,
                            padding: '4px 8px',
                          }}
                        >
                          {task.status}
                        </p>
                      </div>

                      <div style={taskAttemptsStyle}>
                        {task.attemptsCount} Tentativa{task.attemptsCount !== 1 ? 's' : ''} →
                        {' '}
                        <span
                          style={{
                            fontWeight: '500',
                            color:
                              lastStatus === 'approved'
                                ? tokens.sucesso
                                : lastStatus === 'rejected'
                                  ? tokens.perigo
                                  : tokens.textoSuave,
                          }}
                        >
                          {lastResult}
                        </span>
                      </div>

                      <div style={taskDividerStyle} />

                      {task.message && (
                        <div
                          style={{
                            ...messageBoxStyle(
                              task.status === 'Aprovada'
                                ? 'rgba(22, 163, 74, 0.08)'
                                : task.status === 'Rejeitada'
                                  ? 'rgba(220, 38, 38, 0.08)'
                                  : tokens.superficieCard,
                              task.status === 'Aprovada'
                                ? 'rgba(22, 163, 74, 0.2)'
                                : task.status === 'Rejeitada'
                                  ? 'rgba(220, 38, 38, 0.2)'
                                  : tokens.border,
                              task.status === 'Aprovada'
                                ? tokens.sucesso
                                : task.status === 'Rejeitada'
                                  ? tokens.perigo
                                  : tokens.textoSuave
                            ),
                          }}
                        >
                          <p style={taskFieldValueStyle}>{task.message}</p>
                        </div>
                      )}

                      {task.creditsConsumed !== undefined && (
                        <div style={taskFieldRowStyle}>
                          <p style={taskFieldLabelStyle}>Crédito consumido</p>
                          <p style={taskFieldValueStyle}>
                            {task.creditsConsumed} Crédito{task.creditsConsumed !== 1 ? 's' : ''}
                          </p>
                        </div>
                      )}

                      {task.dependsOn && (
                        <div style={taskFieldRowStyle}>
                          <p style={taskFieldLabelStyle}>Depende de:</p>
                          <p style={taskFieldValueStyle}>Tarefa {task.dependsOn}</p>
                        </div>
                      )}

                      <div style={actionsRowStyle}>
                        {task.canViewResult && (
                          <button
                            type="button"
                            role="button"
                            style={borderButtonStyle}
                          >
                            <span style={{ width: 14, height: 14, flexShrink: 0 }} aria-hidden="true">
                              👁️
                            </span>
                            Ver Resultado
                          </button>
                        )}
                        {task.canRetry && (
                          <button
                            type="button"
                            role="button"
                            style={{
                              ...actionButtonStyle(tokens.primaria, '#FFFFFF', '16px 8px'),
                              height: 40,
                              borderRadius: 8,
                            }}
                          >
                            <span style={{ width: 16, height: 16, flexShrink: 0 }} aria-hidden="true">
                              🔄
                            </span>
                            Regenerar (1 Crédito)
                          </button>
                        )}
                        {task.canStartExecution && (
                          <button
                            type="button"
                            role="button"
                            style={{
                              ...actionButtonStyle('#EFF6FF', tokens.primaria, '16px 8px'),
                              height: 40,
                              borderRadius: 8,
                            }}
                          >
                            <span style={{ width: 16, height: 16, flexShrink: 0 }} aria-hidden="true">
                              ▶️
                            </span>
                            Iniciar execução
                          </button>
                        )}
                      </div>

                      {task.status === 'Pendente' && (
                        <div
                          style={{
                            border: `1px solid ${tokens.border}`,
                            borderRadius: 4,
                            padding: '5px 9px',
                            marginTop: tokens.md,
                            backgroundColor: tokens.superficieSidebar,
                            display: 'flex',
                            alignItems: 'center',
                            gap: 4,
                          }}
                        >
                          <span style={{ fontWeight: '600', color: tokens.textoSuave, fontSize: 12 }}>
                            Depende de: Tarefa {task.dependsOn}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
                </section>
              )}

              {/* Conteúdo da aba Pull Request (US10 — CA1–CA6) */}
              {activeTab === 'pull-request' && (
                <section role="tabpanel" id="panel-pull-request" aria-labelledby="tab-pull-request">
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: tokens.md, marginBottom: tokens.lg }}>
                    <h2 role="heading" style={sectionTitleStyle}>
                      Pull Request Final
                    </h2>
                    <p style={sectionDescriptionStyle}>
                      Gere o Pull Request que agrega as alterações aprovadas da Demanda para o Repositório associado.
                    </p>
                  </div>

                  {/* Referência do PR já existente (CA3 / CA4) */}
                  {demand.githubPrNumber && demand.githubPrUrl && (
                    <div
                      style={{
                        backgroundColor: 'rgba(22, 163, 74, 0.08)',
                        border: `1px solid rgba(22, 163, 74, 0.2)`,
                        borderRadius: 8,
                        padding: '13px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: tokens.md,
                        marginBottom: tokens.lg,
                      }}
                    >
                      <span style={{ width: 20, height: 20, flexShrink: 0 }} aria-hidden="true">
                        ✅
                      </span>
                      <div>
                        <p style={sectionTitleStyle}>Pull Request já gerado</p>
                        <p style={{ margin: 0, fontFamily: tokens.font, fontSize: 12, color: tokens.textoSuave }}>
                          Nº {demand.githubPrNumber}
                        </p>
                        <a
                          href={demand.githubPrUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            color: tokens.primaria,
                            fontFamily: tokens.font,
                            fontSize: 13,
                            fontWeight: '500',
                            textDecoration: 'underline',
                          }}
                        >
                          {demand.githubPrUrl}
                        </a>
                      </div>
                    </div>
                  )}

                  {/* Estado de falha persistido (CA5) */}
                  {demand.prFailureReason && !demand.githubPrNumber && (
                    <div
                      style={{
                        backgroundColor: 'rgba(220, 38, 38, 0.08)',
                        border: `1px solid rgba(220, 38, 38, 0.2)`,
                        borderRadius: 8,
                        padding: '13px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: tokens.md,
                        marginBottom: tokens.lg,
                      }}
                    >
                      <span style={{ width: 20, height: 20, flexShrink: 0 }} aria-hidden="true">
                        ⚠️
                      </span>
                      <div>
                        <p style={sectionTitleStyle}>Falha ao gerar Pull Request</p>
                        <p style={{ margin: 0, fontFamily: tokens.font, fontSize: 12, color: tokens.textoSuave }}>
                          {demand.prFailureReason}
                        </p>
                      </div>
                      <button
                        type="button"
                        role="button"
                        onClick={handleGeneratePrFinal}
                        disabled={generatingPr}
                        style={{
                          ...actionButtonStyle(tokens.primaria, '#FFFFFF'),
                          height: 40,
                          borderRadius: 8,
                          marginLeft: 'auto',
                        }}
                      >
                        {generatingPr ? 'Tentando novamente…' : 'Tentar novamente'}
                      </button>
                    </div>
                  )}

                  {/* Ação de geração de PR */}
                  {!demand.githubPrNumber && !demand.prFailureReason && (
                    <div>
                      <button
                        type="button"
                        role="button"
                        data-testid="btn-generate-pr-final"
                        onClick={handleGeneratePrFinal}
                        disabled={generatingPr}
                        style={{
                          ...actionButtonStyle(tokens.primaria, '#FFFFFF'),
                          height: 44,
                          borderRadius: 8,
                          width: '100%',
                        }}
                      >
                        {generatingPr
                          ? 'Gerando Pull Request…'
                          : 'Gerar Pull Request Final'}
                      </button>

                      {/* Erro da geração (CA2 / CA5 / CA6) */}
                      {prGenerationError && (
                        <div
                          style={{
                            backgroundColor: 'rgba(220, 38, 38, 0.08)',
                            border: `1px solid rgba(220, 38, 38, 0.2)`,
                            borderRadius: 8,
                            padding: '13px',
                            marginTop: tokens.md,
                            display: 'flex',
                            alignItems: 'center',
                            gap: tokens.md,
                          }}
                        >
                          <span style={{ width: 20, height: 20, flexShrink: 0 }} aria-hidden="true">
                            ⚠️
                          </span>
                          <p style={{ margin: 0, fontFamily: tokens.font, fontSize: 12, color: tokens.perigo }}>
                            {prGenerationError}
                          </p>
                        </div>
                      )}

                      {/* Sucesso da geração (CA1 / CA3) */}
                      {prGenerationSuccess && (
                        <div
                          style={{
                            backgroundColor: 'rgba(22, 163, 74, 0.08)',
                            border: `1px solid rgba(22, 163, 74, 0.2)`,
                            borderRadius: 8,
                            padding: '13px',
                            marginTop: tokens.md,
                            display: 'flex',
                            alignItems: 'center',
                            gap: tokens.md,
                          }}
                        >
                          <span style={{ width: 20, height: 20, flexShrink: 0 }} aria-hidden="true">
                            ✅
                          </span>
                          <div>
                            <p style={sectionTitleStyle}>Pull Request criado com sucesso</p>
                            <p style={{ margin: 0, fontFamily: tokens.font, fontSize: 12, color: tokens.textoSuave }}>
                              Nº {prGenerationSuccess.githubPrNumber}
                            </p>
                            <a
                              href={prGenerationSuccess.githubPrUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{
                                color: tokens.primaria,
                                fontFamily: tokens.font,
                                fontSize: 13,
                                fontWeight: '500',
                                textDecoration: 'underline',
                              }}
                            >
                              {prGenerationSuccess.githubPrUrl}
                            </a>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </section>
              )}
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
        </main>
      </div>
    </section>
  );
}
