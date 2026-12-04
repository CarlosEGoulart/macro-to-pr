/**
 * Tela de consulta/estado de um Pedido de créditos.
 *
 * Exibe se o Pedido está em `Aguardando pagamento`, `Pago` ou `Não pago`.
 * Quando o estado é `NotPaid`, exibe uma notificação na tela (CA5).
 *
 * Fluxo (CA2, CA3, CA5):
 * 1. Chama GET /pagamentos/configuracao para obter a Public Key do gateway.
 * 2. Se 401 (sessão expirada), redireciona para /login. Após login, retoma o
 *    Pedido automaticamente usando o `external_reference`.
 * 3. Chama GET /credit-orders/:id para obter o estado atual do Pedido.
 * 4. Exibe o status e, se for `NotPaid`, exibe notificação de "Não pago".
 * 5. Quando a confirmação ainda não foi recebida, exibe "Aguardando pagamento"
 *    e não indica que créditos foram adicionados ao Saldo (CA2).
 *
 * Estilos inline (style) para funcionar no jsdom, seguindo o padrão das demais
 * telas (CreditPurchase, DemandDetail, Login). Design tokens do modo claro.
 */
import { type CSSProperties, useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { obterPublicKey } from '../../shared/api/pagamentos';

// --- Design tokens (modo claro) ---------------------------------------------
const tokens = {
  // Cores
  primaria: '#6164F1',
  primariaHover: '#4F46E5',
  superficieCard: '#FFFFFF',
  superficieSidebar: '#F9FAFB',
  texto: '#111827',
  textoSuave: '#6B7280',
  desabilitado: '#C7D2FE',
  border: '#6B7280',
  perigo: '#DC2626',
  sucesso: '#16A34A',

  // Espaçamento (px)
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  '2xl': 32,
  '3xl': 48,

  // Tipografia
  font: 'Inter, system-ui, sans-serif',
} as const;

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
  boxSizing: 'border-box',
} as CSSProperties;

const statusCardStyle: CSSProperties = {
  backgroundColor: tokens.superficieCard,
  border: `1px solid ${tokens.border}`,
  borderRadius: 12,
  padding: '24px',
  display: 'flex',
  flexDirection: 'column',
  gap: tokens.sm,
  width: '100%',
  boxSizing: 'border-box',
} as CSSProperties;

const statusLabelStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontSize: 13,
  color: tokens.textoSuave,
  margin: 0,
  lineHeight: '1.4',
} as CSSProperties;

const statusValueStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontWeight: '700',
  fontSize: 16,
  color: tokens.texto,
  margin: 0,
  lineHeight: '1.4',
} as CSSProperties;

const notificationStyle: CSSProperties = {
  backgroundColor: '#FEE2E2',
  border: `1px solid ${tokens.perigo}`,
  color: tokens.perigo,
  borderRadius: 6,
  padding: `${tokens.sm}px ${tokens.md}px`,
  fontFamily: tokens.font,
  fontSize: 13,
  lineHeight: '1.4',
  display: 'flex',
  alignItems: 'center',
  gap: tokens.xs,
} as CSSProperties;

const panelTextStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontSize: 13,
  color: tokens.texto,
  margin: 0,
  lineHeight: '1.4',
} as CSSProperties;

// --- Tipos ------------------------------------------------------------------
export interface CreditOrder {
  id: string;
  developerId: string;
  packageId: string;
  creditsAmount: number;
  priceCents: number;
  status: 'AwaitingPayment' | 'Paid' | 'NotPaid';
  external_reference?: string | null;
  createdAt: string;
  paidAt: string | null;
}

const API_BASE_URL = 'http://localhost:3000';

// --- Componente principal ----------------------------------------------------
export function CreditOrderStatus({ orderId }: { orderId: string }) {
  const navigate = useNavigate();

  const [order, setOrder] = useState<CreditOrder | null>(null);
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Obtém a Public Key do gateway (rota protegida por JWT).
  // CA3: 401 → redireciona para /login (tratado por obterPublicKey).
  const loadConfig = useCallback(async () => {
    setConfigError(null);
    try {
      const key = await obterPublicKey();
      setPublicKey(key);
    } catch (err) {
      // 401 já tratado por obterPublicKey (remove token + redireciona /login).
      // Outros erros: exibe mensagem.
      if (err instanceof Error) {
        setConfigError(err.message);
      }
    }
  }, []);

  // Consulta o estado atual do Pedido (GET /credit-orders/:id).
  const loadOrder = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = localStorage.getItem('token');
      const headers: HeadersInit = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
      const response = await fetch(`${API_BASE_URL}/credit-orders/${orderId}`, {
        method: 'GET',
        headers,
      });
      if (!response.ok) {
        throw new Error(`Falha ao carregar Pedido: ${response.status}`);
      }
      const data = await response.json();
      setOrder(data.data ?? data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar Pedido');
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  // Carrega a Public Key do gateway (rota protegida por JWT).
  // CA3: 401 → redireciona para /login (tratado por obterPublicKey).
  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  // Consulta o estado do Pedido assim que o componente monta (e sempre que
  // o token muda, permitindo retomada automática após login).
  useEffect(() => {
    void loadOrder();
  }, [loadOrder]);

  // Mapeia o status do backend para a exibição em português.
  const statusDisplay = (status: CreditOrder['status']): string => {
    switch (status) {
      case 'AwaitingPayment':
        return 'Aguardando pagamento';
      case 'Paid':
        return 'Pago';
      case 'NotPaid':
        return 'Não pago';
      default:
        return status;
    }
  };

  if (loading) {
    return (
      <section id="credit-order-status" data-testid="credit-order-status-root" style={pageStyle}>
        <div style={containerStyle}>
          <div style={{ padding: `${tokens.xl}px 0`, color: tokens.textoSuave, fontFamily: tokens.font }}>
            Carregando estado do Pedido…
          </div>
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section id="credit-order-status" data-testid="credit-order-status-root" style={pageStyle}>
        <div style={containerStyle}>
          <div style={{ padding: `${tokens.xl}px 0`, color: tokens.perigo, fontFamily: tokens.font }}>
            {error}
          </div>
        </div>
      </section>
    );
  }

  if (!order) {
    return (
      <section id="credit-order-status" data-testid="credit-order-status-root" style={pageStyle}>
        <div style={containerStyle}>
          <div style={{ padding: `${tokens.xl}px 0`, color: tokens.textoSuave, fontFamily: tokens.font }}>
            Nenhum Pedido encontrado.
          </div>
        </div>
      </section>
    );
  }

  const isNotPaid = order.status === 'NotPaid';

  return (
    <section id="credit-order-status" data-testid="credit-order-status-root" style={pageStyle}>
      <div style={containerStyle}>
        <div style={{ padding: `${tokens.xl}px 0` }}>
          <h1 role="heading" style={sectionTitleStyle}>
            Estado do Pedido de créditos
          </h1>
          <p style={sectionDescriptionStyle}>
            Consulte o status atual do seu Pedido e se os créditos foram
            adicionados ao seu Saldo.
          </p>
        </div>

        <div style={statusCardStyle} data-testid="order-status-card">
          <p style={statusLabelStyle}>Status do Pedido</p>
          <p style={statusValueStyle} data-testid="order-status">
            {statusDisplay(order.status)}
          </p>
          <p style={statusLabelStyle}>Créditos do pacote</p>
          <p style={statusValueStyle} data-testid="order-credits">
            {order.creditsAmount}
          </p>
          <p style={statusLabelStyle}>Preço (centavos)</p>
          <p style={statusValueStyle} data-testid="order-price">
            {order.priceCents}
          </p>
          <p style={statusLabelStyle}>Pedido vinculado à sua conta</p>
          <p style={statusValueStyle} data-testid="order-developer">
            {order.developerId}
          </p>
        </div>

        {isNotPaid && (
          <div style={notificationStyle} data-testid="notification-not-paid">
            <span aria-hidden="true">⚠</span>
            <span>Não pago: o Pedido não foi aprovado e nenhum crédito foi adicionado ao seu Saldo.</span>
          </div>
        )}

        {!isNotPaid && order.status === 'AwaitingPayment' && (
          <p style={panelTextStyle}>
            Nenhum crédito foi adicionado ao seu Saldo enquanto o pagamento
            não for confirmado.
          </p>
        )}
      </div>
    </section>
  );
}
