/**
 * Card Payment Brick do Mercado Pago.
 *
 * Carrega o SDK do Mercado Pago do CDN (https://sdk.mercadopago.com/js/v2 — não
 * copiado para o projeto), obtém a Public Key de GET /pagamentos/configuracao
 * (rota protegida por JWT), monta o brick de cartão e, ao submeter, envia
 * apenas `token`, `payment_method_id` e `identificação` (CPF) — nunca o valor.
 *
 * Fluxo:
 * 1. Carrega o SDK do Mercado Pago do CDN via <script>.
 * 2. Obtém a Public Key de GET /pagamentos/configuracao.
 * 3. Inicializa o MercadoPago com a publicKey e monta o cardPayment brick.
 * 4. Ao submeter o formulário, envia token, payment_method_id e identificação
 *    para POST /credit-orders/:id/pagamento (o valor vem do servidor, nunca do
 *    navegador).
 *
 * Estilos inline (style) para funcionar no jsdom, seguindo o padrão das demais
 * telas. Design tokens do modo claro.
 */
import { type CSSProperties, useEffect, useRef, useState, useCallback } from 'react';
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

const formLabelStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontSize: 13,
  color: tokens.textoSuave,
  margin: '0 0 4px 0',
  lineHeight: '1.4',
} as CSSProperties;

const errorStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontWeight: '400',
  fontSize: 12,
  color: tokens.perigo,
  marginTop: tokens.sm,
  lineHeight: '1.4',
} as CSSProperties;

const primaryButtonStyle: CSSProperties = {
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
} as CSSProperties;

const primaryButtonDisabledStyle: CSSProperties = {
  ...primaryButtonStyle,
  backgroundColor: tokens.desabilitado,
  color: tokens.textoSuave,
  cursor: 'not-allowed',
  opacity: 0.6,
} as CSSProperties;

// --- Tipo do window MercadoPago (injetado pelo SDK do CDN) ------------------
interface MercadoPagoStatic {
  bricks: () => {
    create: (
      type: string,
      id: string,
      opts?: unknown,
    ) => Promise<{ mount: () => void; unmount: () => void }>;
  };
  (publicKey: string, options?: { locale?: string }): MercadoPagoStatic;
}

declare global {
  interface Window {
    MercadoPago?: MercadoPagoStatic;
  }
}

const MP_SDK_URL = 'https://sdk.mercadopago.com/js/v2';
const BRICK_CONTAINER_ID = 'formulario-cartao';

// --- Props ------------------------------------------------------------------
interface CardPaymentBrickProps {
  orderId: string;
  externalReference: string;
  payerEmail: string;
}

// --- Componente principal ----------------------------------------------------
export function CardPaymentBrick({
  orderId,
  externalReference,
  payerEmail,
}: CardPaymentBrickProps) {
  const navigate = useNavigate();

  const brickContainerRef = useRef<HTMLDivElement>(null);
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [mp, setMp] = useState<MercadoPagoStatic | null>(null);
  const [loading, setLoading] = useState(true);
  const [sdkLoading, setSdkLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [brickError, setBrickError] = useState<string | null>(null);

  // 1. Carrega o SDK do Mercado Pago do CDN.
  const loadSdk = useCallback((): Promise<void> => {
    return new Promise((resolve, reject) => {
      if (window.MercadoPago) {
        setSdkLoading(false);
        resolve();
        return;
      }
      const existing = document.querySelector(`script[src="${MP_SDK_URL}"]`);
      if (existing) {
        // Aguarda o SDK carregar.
        const timer = setInterval(() => {
          if (window.MercadoPago) {
            clearInterval(timer);
            setSdkLoading(false);
            resolve();
          }
        }, 50);
        setTimeout(() => {
          clearInterval(timer);
          reject(new Error('Timeout ao carregar SDK do Mercado Pago'));
        }, 10000);
        return;
      }
      const script = document.createElement('script');
      script.src = MP_SDK_URL;
      script.async = true;
      script.onload = () => {
        setSdkLoading(false);
        resolve();
      };
      script.onerror = () => {
        reject(new Error('Falha ao carregar SDK do Mercado Pago'));
      };
      document.head.appendChild(script);
    });
  }, []);

  // 2. Obtém a Public Key e inicializa o MercadoPago.
  const initMercadoPago = useCallback(async () => {
    try {
      const key = await obterPublicKey();
      setPublicKey(key);
      if (window.MercadoPago) {
        setMp(window.MercadoPago(key, { locale: 'pt-BR' }));
      }
    } catch (err) {
      // 401 já tratado por obterPublicKey (remove token + redireciona /login).
      if (err instanceof Error) {
        setError(err.message);
      }
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setLoading(true);
      setError(null);
      try {
        await loadSdk();
        if (!cancelled) {
          await initMercadoPago();
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Erro ao inicializar pagamento');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadSdk, initMercadoPago]);

  // 3. Monta o brick quando o SDK e a Public Key estiverem prontos.
  useEffect(() => {
    if (!mp || !publicKey || !brickContainerRef.current) return;

    let cancelled = false;
    void (async () => {
      setBrickError(null);
      try {
        const bricks = mp.bricks();
        const brick = await bricks.create('cardPayment', BRICK_CONTAINER_ID, {
          initialization: {
            amount: 0, // Valor exibido apenas; o valor real vem do servidor.
            payer: {
              email: payerEmail,
            },
          },
          customization: {
            visual: {
              style: {
                theme: 'default' as const,
              },
            },
          },
          callbacks: {
            onSubmit: async (formData: unknown) => {
              // CA: envia apenas token, payment_method_id e identificação.
              // Nunca envia o valor (o servidor usa o valor do banco).
              const data = formData as Record<string, unknown>;
              const token = data.token as string | undefined;
              const paymentMethodId = data.payment_method_id as string | undefined;
              const identification = data.identification as
                | { type: string; number: string }
                | undefined;

              if (!token || !paymentMethodId || !identification) {
                setBrickError('Dados do pagamento incompletos.');
                return;
              }

              try {
                const tokenStr = localStorage.getItem('token');
                const headers: HeadersInit = {
                  'Content-Type': 'application/json',
                };
                if (tokenStr) {
                  headers['Authorization'] = `Bearer ${tokenStr}`;
                }
                const response = await fetch(
                  `http://localhost:3000/credit-orders/${orderId}/pagamento`,
                  {
                    method: 'POST',
                    headers,
                    body: JSON.stringify({
                      token,
                      payment_method_id: paymentMethodId,
                      identification,
                    }),
                  },
                );

                if (response.status === 401) {
                  localStorage.removeItem('token');
                  window.location.href = '/login';
                  return;
                }

                if (!response.ok) {
                  setBrickError(`Falha ao processar pagamento: ${response.status}`);
                  return;
                }

                // Sucesso: o backend processou o pagamento. O Pedido será
                // atualizado via webhook (assíncrono). Navega de volta para
                // consultar o estado do Pedido.
                navigate(`/credit-orders/${orderId}`);
              } catch {
                setBrickError('Erro de conexão ao processar pagamento.');
              }
            },
            onError: (err: unknown) => {
              setBrickError(
                err instanceof Error ? err.message : 'Erro no brick de pagamento',
              );
            },
          },
        } as unknown as Record<string, unknown>);
        if (!cancelled) {
          // O brick já renderiza no container; mount é opcional.
          void brick;
        }
      } catch (err) {
        if (!cancelled) {
          setBrickError(
            err instanceof Error ? err.message : 'Erro ao montar brick de pagamento',
          );
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [mp, publicKey, orderId, externalReference, payerEmail, navigate]);

  if (loading) {
    return (
      <section id="card-payment-brick" data-testid="card-payment-brick-root" style={pageStyle}>
        <div style={containerStyle}>
          <div style={{ padding: `${tokens.xl}px 0`, color: tokens.textoSuave, fontFamily: tokens.font }}>
            Carregando pagamento…
          </div>
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section id="card-payment-brick" data-testid="card-payment-brick-root" style={pageStyle}>
        <div style={containerStyle}>
          <div style={{ padding: `${tokens.xl}px 0`, color: tokens.perigo, fontFamily: tokens.font }}>
            {error}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section id="card-payment-brick" data-testid="card-payment-brick-root" style={pageStyle}>
      <div style={containerStyle}>
        <div style={{ padding: `${tokens.xl}px 0` }}>
          <h1 role="heading" style={sectionTitleStyle}>Pagamento com Cartão</h1>
          <p style={sectionDescriptionStyle}>
            Preencha os dados do cartão para concluir o pagamento do seu Pedido
            de créditos. O valor é definido pelo servidor, nunca pelo navegador.
          </p>
        </div>

        <div style={cardStyle} data-testid="payment-card">
          <p style={formLabelStyle} htmlFor="formulario-cartao">
            Formulário de pagamento
          </p>
          <div
            id={BRICK_CONTAINER_ID}
            ref={brickContainerRef}
            data-testid="mercadopago-brick-container"
            style={{ width: '100%', height: 'auto' }}
          />
          {brickError && (
            <span data-testid="card-payment-error" style={errorStyle}>
              {brickError}
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
