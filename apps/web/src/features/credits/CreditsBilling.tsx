/**
 * Tela de Créditos & Faturamento — /creditos-faturamento.
 *
 * Reproduz fielmente o protótipo do Figma (node-id=163-2689):
 * - Saldo disponível
 * - Pedido atual com status (sem amarelo/amber)
 * - Botão Continuar para pagamento
 * - Tabela de histórico de movimentações: DATA / DESCRIÇÃO / CRÉDITOS / SALDO / STATUS
 *
 * Estilos inline (style) para jsdom. Design tokens do modo claro.
 */
import { type CSSProperties, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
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
interface CreditBalance {
  developerId: string;
  amount: number;
  updatedAt: string;
}

interface CreditOrder {
  id: string;
  developerId: string;
  packageId: string;
  creditsAmount: number;
  priceCents: number;
  status: 'AwaitingPayment' | 'Paid' | 'NotPaid';
  createdAt: string;
  paidAt: string | null;
}

interface CreditMovement {
  id: string;
  developerId: string;
  type: 'Credit' | 'Debit';
  amount: number;
  balanceAfter: number;
  source: 'CreditOrder' | 'ExecutionAttempt' | 'Refund';
  sourceId: string;
  createdAt: string;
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

// --- Status do pedido (sem amarelo/amber) -----------------------------------
const orderStatusStyle: (bg: string, fg: string) => CSSProperties = (bg, fg) => ({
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

// --- Botão primário ---------------------------------------------------------
const btnPrimaryStyle: CSSProperties = {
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
  justifyContent: 'center',
  gap: 6,
  lineHeight: '1',
  width: '100%',
} as CSSProperties;

// --- Tabela de histórico -----------------------------------------------------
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

const statusBadgeSmallStyle: (bg: string, fg: string) => CSSProperties = (bg, fg) => ({
  fontFamily: tokens.font,
  fontWeight: '500',
  fontSize: 10,
  color: fg,
  backgroundColor: bg,
  borderRadius: 9999,
  padding: '3px 8px',
  lineHeight: '1',
  whiteSpace: 'nowrap',
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
} as CSSProperties);

// --- Componente principal ----------------------------------------------------
export function CreditsBilling() {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  const balanceQuery = useQuery({
    queryKey: ['credit-balance'],
    queryFn: async () => {
      const response = await apiService.request('/credit-balance');
      if (!response.ok) {
        throw new Error('Falha ao carregar saldo.');
      }
      const { data } = await response.json();
      return data as CreditBalance;
    },
    retry: false,
  });

  const ordersQuery = useQuery({
    queryKey: ['credit-orders'],
    queryFn: async () => {
      const response = await apiService.request('/credit-orders');
      if (!response.ok) {
        throw new Error('Falha ao carregar pedidos.');
      }
      const { data } = await response.json();
      return data as CreditOrder[];
    },
    retry: false,
  });

  const movementsQuery = useQuery({
    queryKey: ['credit-movements'],
    queryFn: async () => {
      const response = await apiService.request('/credit-movements');
      if (!response.ok) {
        throw new Error('Falha ao carregar movimentações.');
      }
      const { data } = await response.json();
      return data as CreditMovement[];
    },
    retry: false,
  });

  const isLoading = balanceQuery.isLoading || ordersQuery.isLoading || movementsQuery.isLoading;
  const balance = balanceQuery.data as CreditBalance | undefined;
  const orders = (ordersQuery.data as CreditOrder[]) ?? [];
  const movements = (movementsQuery.data as CreditMovement[]) ?? [];

  const currentOrder = orders.find((o) => o.status === 'AwaitingPayment') ?? orders[0];

  const statusConfig: Record<string, { bg: string; fg: string; label: string }> = {
    AwaitingPayment: { bg: 'rgba(97, 100, 241, 0.1)', fg: tokens.primaria, label: 'Aguardando pagamento' },
    Paid: { bg: 'rgba(22, 163, 74, 0.1)', fg: tokens.sucesso, label: 'Pago' },
    NotPaid: { bg: 'rgba(220, 38, 38, 0.1)', fg: tokens.perigo, label: 'Não pago' },
  };

  const handleContinueToPayment = () => {
    if (!currentOrder) return;
    navigate(`/credit-purchase?orderId=${currentOrder.id}`);
  };

  if (isLoading) {
    return (
      <section style={pageStyle}>
        <Header />
        <div style={{ padding: `${tokens.xl}px 0`, color: tokens.textoSuave, fontFamily: tokens.font }}>
          Carregando créditos & faturamento…
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section style={pageStyle}>
        <Header />
        <div style={{ padding: `${tokens.xl}px 0`, color: tokens.perigo, fontFamily: tokens.font }}>
          {error}
        </div>
      </section>
    );
  }

  const statusConf = statusConfig[currentOrder?.status ?? 'AwaitingPayment'] ?? statusConfig.AwaitingPayment;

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

          {/* Título */}
          <h1 role="heading" style={{
            fontFamily: tokens.font,
            fontWeight: '600',
            fontSize: 24,
            color: tokens.texto,
            margin: '0 0 8px 0',
            lineHeight: '1.2',
          }}>
            Créditos & Faturamento
          </h1>
          <p style={sectionDescriptionStyle}>
            Gerencie seu saldo de créditos, pedidos e histórico de movimentações.
          </p>

          <div style={columnsStyle}>
            {/* Coluna esquerda: Saldo e Pedido atual */}
            <section style={leftColumnStyle}>
              {/* Saldo disponível */}
              <div style={cardStyle}>
                <p style={sectionTitleStyle}>Saldo disponível</p>
                <p style={{
                  fontFamily: tokens.font,
                  fontWeight: '700',
                  fontSize: 32,
                  color: tokens.texto,
                  margin: '0 0 8px 0',
                  lineHeight: '1',
                }}>
                  {balance?.amount ?? 0} Crédito{balance?.amount !== 1 ? 's' : ''}
                </p>
                <p style={{ fontFamily: tokens.font, fontSize: 13, color: tokens.textoSuave, margin: 0 }}>
                  Seu saldo atual para execução de Tarefas.
                </p>
              </div>

              {/* Pedido atual */}
              <div style={cardStyle}>
                <p style={sectionTitleStyle}>Pedido atual</p>
                <p style={statusBadgeSmallStyle(statusConf.bg, statusConf.fg)}>
                  {statusConf.label}
                </p>
                {currentOrder && (
                  <>
                    <p style={{ margin: '12px 0 0 0', fontFamily: tokens.font, fontSize: 14, color: tokens.texto }}>
                      {currentOrder.creditsAmount} Crédito{currentOrder.creditsAmount !== 1 ? 's' : ''}
                    </p>
                    <p style={{ fontFamily: tokens.font, fontSize: 13, color: tokens.textoSuave, margin: '4px 0 0 0' }}>
                      R$ {(currentOrder.priceCents / 100).toFixed(2).replace('.', ',')}
                    </p>
                    <p style={{ fontFamily: tokens.font, fontSize: 13, color: tokens.textoSuave, margin: '8px 0 0 0' }}>
                      Criado em:{' '}
                      {new Date(currentOrder.createdAt).toLocaleString('pt-BR')}
                    </p>
                    <button
                      type="button"
                      role="button"
                      onClick={handleContinueToPayment}
                      style={btnPrimaryStyle}
                    >
                      Continuar para pagamento
                    </button>
                  </>
                )}
                {!currentOrder && (
                  <p style={{ fontFamily: tokens.font, fontSize: 14, color: tokens.textoSuave, margin: '12px 0 0 0' }}>
                    Nenhum pedido pendente.
                  </p>
                )}
              </div>
            </section>

            {/* Coluna direita: Histórico de Movimentações */}
            <section style={rightColumnStyle}>
              <div style={cardStyle}>
                <p style={sectionTitleStyle}>Histórico de Movimentações</p>
                <table style={tableStyle}>
                  <thead>
                    <tr>
                      <th style={tableHeaderStyle}>DATA</th>
                      <th style={tableHeaderStyle}>DESCRIÇÃO</th>
                      <th style={tableHeaderStyle}>CRÉDITOS</th>
                      <th style={tableHeaderStyle}>SALDO</th>
                      <th style={tableHeaderStyle}>STATUS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {movements.length ? (
                      movements.map((m) => (
                        <tr key={m.id}>
                          <td style={tableCellStyle}>
                            {new Date(m.createdAt).toLocaleString('pt-BR')}
                          </td>
                          <td style={tableCellStyle}>
                            {m.type === 'Credit'
                              ? `Crédito via pedido ${m.sourceId.slice(0, 8)}`
                              : `Débito via execução ${m.sourceId.slice(0, 8)}`}
                          </td>
                          <td style={tableCellStyle}>
                            {m.type === 'Credit' ? '+' : '-'}{m.amount}
                          </td>
                          <td style={tableCellStyle}>{m.balanceAfter}</td>
                          <td style={tableCellStyle}>
                            <span style={statusBadgeSmallStyle(m.type === 'Credit' ? 'rgba(22, 163, 74, 0.1)' : 'rgba(220, 38, 38, 0.1)', m.type === 'Credit' ? tokens.sucesso : tokens.perigo)}>
                              {m.type === 'Credit' ? 'Crédito' : 'Débito'}
                            </span>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td style={{
                          ...tableCellStyle,
                          color: tokens.textoSuave,
                          textAlign: 'center',
                          padding: '24px 8px',
                          colSpan: 5,
                        }}>
                          Nenhuma movimentação registrada.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </main>
      </div>
    </section>
  );
}
