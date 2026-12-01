/**
 * Tela de compra de créditos — listar pacotes ativos e confirmar compra.
 *
 * Fluxo (CA1):
 * 1. Lista os Pacotes de créditos ativos disponíveis (GET /credit-packages).
 * 2. O Desenvolvedor escolhe um pacote e confirma a intenção de compra.
 * 3. Chama createCreditOrder(packageId) (POST /credit-orders) com o token JWT.
 * 4. Ao sucesso, exibe o status "Aguardando pagamento" do Pedido criado.
 * 5. Nenhum crédito é adicionado ao Saldo (regra do backend; o front apenas exibe o pedido).
 *
 * Estilos inline (style) para funcionar no jsdom, seguindo o padrão das demais
 * telas (DemandDetail, Login). Design tokens do modo claro.
 */
import {
  type CSSProperties,
  useState,
  useCallback,
} from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { listCreditPackages, createCreditOrder, CreditOrder, ApiError } from './apiService';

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
  boxSizing: 'border-box',
} as CSSProperties;

const packageCardStyle: CSSProperties = {
  backgroundColor: tokens.superficieCard,
  border: `1px solid ${tokens.border}`,
  borderRadius: 8,
  padding: tokens.md,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  width: '100%',
  boxSizing: 'border-box',
  cursor: 'pointer',
} as CSSProperties;

const packageCardSelectedStyle: CSSProperties = {
  ...packageCardStyle,
  border: `2px solid ${tokens.primaria}`,
  backgroundColor: 'rgba(97, 100, 241, 0.05)',
} as CSSProperties;

const packageInfoStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: tokens.xs,
} as CSSProperties;

const packageNameStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontWeight: '600',
  fontSize: 14,
  color: tokens.texto,
  margin: 0,
  lineHeight: '1.4',
} as CSSProperties;

const packageDetailStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontSize: 13,
  color: tokens.textoSuave,
  margin: 0,
  lineHeight: '1.4',
} as CSSProperties;

const radioStyle: CSSProperties = {
  width: 20,
  height: 20,
  flexShrink: 0,
  marginLeft: tokens.md,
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

const errorStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontWeight: '400',
  fontSize: 12,
  color: tokens.perigo,
  marginTop: tokens.sm,
  lineHeight: '1.4',
} as CSSProperties;

const panelTextStyle: CSSProperties = {
  fontFamily: tokens.font,
  fontSize: 13,
  color: tokens.texto,
  margin: 0,
  lineHeight: '1.4',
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

// --- Componente principal ----------------------------------------------------
export function CreditPurchase() {
  const [selectedPackageId, setSelectedPackageId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const queryClient = useQueryClient();

  // Armazena o pedido criado para exibição do status "Aguardando pagamento".
  // Declarado antes do useMutation para evitar uso antes da declaração (TDZ).
  const [createdOrder, setCreatedOrder] = useState<CreditOrder | null>(null);

  // Lista os pacotes de créditos ativos.
  const packagesQuery = useQuery({
    queryKey: ['credit-packages'],
    queryFn: listCreditPackages,
    retry: false,
  });

  // Cria o Pedido de créditos ao confirmar a compra.
  const createOrderMutation = useMutation({
    mutationFn: (packageId: string) => createCreditOrder(packageId),
    onSuccess: (order) => {
      // Invalida a listagem para refletir possíveis mudanças e exibe o pedido criado.
      void queryClient.invalidateQueries({ queryKey: ['credit-packages'] });
      setSelectedPackageId(null);
      setError(null);
      // Armazena o pedido criado para exibição do status "Aguardando pagamento".
      // O componente renderiza a tela de confirmação com base no `createdOrder`.
      void setCreatedOrder(order);
    },
    onError: (err: unknown) => {
      const apiErr = err as ApiError;
      if (apiErr.status === 403) {
        setError('Você não tem permissão para criar este Pedido de créditos.');
      } else if (apiErr.status === 400) {
        setError(apiErr.message || 'Não foi possível criar o Pedido de créditos.');
      } else {
        setError('Não foi possível criar o Pedido de créditos. Tente novamente.');
      }
    },
  });

  const isLoading = packagesQuery.isLoading;
  const packages = packagesQuery.data ?? [];
  const activePackages = packages.filter((p) => p.active);
  const canCreate = !!selectedPackageId && !createOrderMutation.isPending;

  const handleSelectPackage = useCallback((packageId: string) => {
    setSelectedPackageId(packageId);
    setError(null);
  }, []);

  const handleConfirm = useCallback(() => {
    if (!selectedPackageId || createOrderMutation.isPending) return;
    setError(null);
    void createOrderMutation.mutate(selectedPackageId);
  }, [selectedPackageId, createOrderMutation]);

  // Tela de confirmação: Pedido criado, aguardando pagamento.
  if (createdOrder) {
    return (
      <section id="credit-purchase" data-testid="credit-purchase-root" style={pageStyle}>
        <div style={containerStyle}>
          <div style={columnsStyle}>
            <section style={leftColumnStyle}>
              <h1 role="heading" style={sectionTitleStyle}>
                Pedido de créditos criado
              </h1>
              <p style={sectionDescriptionStyle}>
                Seu Pedido foi registrado e está aguardando confirmação de pagamento.
              </p>
              <div style={statusCardStyle}>
                <p style={statusLabelStyle}>Status do Pedido</p>
                <p style={statusValueStyle} data-testid="order-status">
                  {createdOrder.status === 'AwaitingPayment' ? 'Aguardando pagamento' : createdOrder.status}
                </p>
                <p style={statusLabelStyle}>Créditos do pacote</p>
                <p style={statusValueStyle} data-testid="order-credits">
                  {createdOrder.creditsAmount}
                </p>
                <p style={statusLabelStyle}>Preço (centavos)</p>
                <p style={statusValueStyle} data-testid="order-price">
                  {createdOrder.priceCents}
                </p>
                <p style={statusLabelStyle}>Pedido vinculado à sua conta</p>
                <p style={statusValueStyle} data-testid="order-developer">
                  {createdOrder.developerId}
                </p>
              </div>
              <p style={statusLabelStyle}>
                Nenhum crédito foi adicionado ao seu Saldo enquanto o pagamento não for confirmado.
              </p>
            </section>
            <aside style={rightColumnStyle}>
              <div style={cardStyle}>
                <p style={sectionTitleStyle}>Resumo do pacote</p>
                <p style={packageDetailStyle}>Pacote: {createdOrder.packageId}</p>
                <p style={packageDetailStyle}>Créditos: {createdOrder.creditsAmount}</p>
                <p style={packageDetailStyle}>Preço: {createdOrder.priceCents} centavos</p>
              </div>
            </aside>
          </div>
        </div>
      </section>
    );
  }

  // Tela de escolha de pacote.
  if (isLoading) {
    return (
      <section id="credit-purchase" data-testid="credit-purchase-root" style={pageStyle}>
        <div style={{ padding: `${tokens.xl}px 0`, color: tokens.textoSuave, fontFamily: tokens.font }}>
          Carregando pacotes de créditos…
        </div>
      </section>
    );
  }

  if (packagesQuery.error) {
    return (
      <section id="credit-purchase" data-testid="credit-purchase-root" style={pageStyle}>
        <div style={{ padding: `${tokens.xl}px 0`, color: tokens.perigo, fontFamily: tokens.font }}>
          Não foi possível carregar os pacotes de créditos.
        </div>
      </section>
    );
  }

  return (
    <section id="credit-purchase" data-testid="credit-purchase-root" style={pageStyle}>
      <div style={containerStyle}>
        <div style={columnsStyle}>
          <section style={leftColumnStyle}>
            <h1 role="heading" style={sectionTitleStyle}>
              Comprar Créditos
            </h1>
            <p style={sectionDescriptionStyle}>
              Escolha um Pacote de créditos ativo e confirme a intenção de compra.
              O Pedido será criado em status "Aguardando pagamento".
            </p>

            {activePackages.length === 0 && (
              <p style={errorStyle}>
                Nenhum Pacote de créditos ativo disponível no momento.
              </p>
            )}

            <div style={cardStyle} data-testid="packages-list">
              {activePackages.map((pkg) => {
                const selected = selectedPackageId === pkg.id;
                return (
                  <button
                    key={pkg.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    data-testid={`package-${pkg.id}`}
                    onClick={() => handleSelectPackage(pkg.id)}
                    style={selected ? packageCardSelectedStyle : packageCardStyle}
                  >
                    <div style={packageInfoStyle}>
                      <p style={packageNameStyle}>{pkg.name}</p>
                      <p style={packageDetailStyle}>
                        {pkg.creditsAmount} Crédito{pkg.creditsAmount !== 1 ? 's' : ''}
                      </p>
                      <p style={packageDetailStyle}>
                        Preço: {pkg.priceCents} centavos
                      </p>
                    </div>
                    <input
                      type="radio"
                      checked={selected}
                      onChange={() => handleSelectPackage(pkg.id)}
                      style={radioStyle}
                      readOnly
                    />
                  </button>
                );
              })}
            </div>

            {error && (
              <span data-testid="credit-purchase-error" style={errorStyle}>
                {error}
              </span>
            )}

            <button
              type="button"
              role="button"
              data-testid="btn-confirmar-compra"
              disabled={!canCreate || createOrderMutation.isPending}
              onClick={handleConfirm}
              style={
                createOrderMutation.isPending
                  ? primaryButtonDisabledStyle
                  : canCreate
                    ? primaryButtonStyle
                    : primaryButtonDisabledStyle
              }
            >
              {createOrderMutation.isPending
                ? 'Criando Pedido…'
                : !selectedPackageId
                  ? 'Escolha um pacote'
                  : 'Confirmar compra'}
            </button>
          </section>

          <aside style={rightColumnStyle}>
            <div style={cardStyle}>
              <p style={sectionTitleStyle}>Como funciona</p>
              <p style={panelTextStyle}>
                1. Escolha um Pacote de créditos ativo.
              </p>
              <p style={panelTextStyle}>
                2. Confirme a intenção de compra. Um Pedido será criado em
                "Aguardando pagamento".
              </p>
              <p style={panelTextStyle}>
                3. Nenhum crédito é adicionado ao seu Saldo até o pagamento ser
                confirmado (etapa externa, fora deste fluxo).
              </p>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
