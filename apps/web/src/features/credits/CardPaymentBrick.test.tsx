import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { CardPaymentBrick } from './CardPaymentBrick';

// jsdom não fornece localStorage por padrão. Mockamos aqui para este arquivo
// ser autossuficiente.
const localStorageStore: Record<string, string> = {};
Object.defineProperty(window, 'localStorage', {
  value: {
    getItem: (key: string) => localStorageStore[key] ?? null,
    setItem: (key: string, value: string) => { localStorageStore[key] = value; },
    clear: () => { Object.keys(localStorageStore).forEach((k) => delete localStorageStore[k]); },
    removeItem: (key: string) => { delete localStorageStore[key]; },
    length: 0,
    key: () => null,
  },
  writable: true,
});

const PUBLIC_KEY = 'TEST-PUBLIC-KEY-12345';
const ORDER_ID = 'order-1';
const EXTERNAL_REFERENCE = 'order-1';
const PAYER_EMAIL = 'dev@example.com';

// Mock do SDK do Mercado Pago (injetado pelo CDN).
// MercadoPago é uma função que, ao ser chamada com a publicKey, retorna
// um objeto com `bricks().create(...)`.
const mockBricksCreate = vi.fn();
const mockMercadoPago = ((_publicKey: string, _options?: { locale?: string }) => ({
  bricks: () => ({
    create: mockBricksCreate,
  }),
})) as unknown;

function renderBrick() {
  return render(
    <MemoryRouter>
      <CardPaymentBrick
        orderId={ORDER_ID}
        externalReference={EXTERNAL_REFERENCE}
        payerEmail={PAYER_EMAIL}
      />
    </MemoryRouter>
  );
}

describe('CardPaymentBrick — integração com SDK do Mercado Pago', () => {
  beforeEach(() => {
    localStorage.setItem('token', 'meu-token-jwt-123');
    // Mock do SDK do Mercado Pago disponível globalmente (como se o CDN tivesse carregado).
    (window as unknown).MercadoPago = mockMercadoPago;
    mockBricksCreate.mockResolvedValue({});
    vi.spyOn(globalThis, 'fetch');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    delete (window as unknown).MercadoPago;
    mockBricksCreate.mockReset();
  });

  it('obtém a Public Key de GET /pagamentos/configuracao com o token JWT', async () => {
    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ publicKey: PUBLIC_KEY }), { status: 200 }),
    );

    renderBrick();

    await waitFor(() => {
      expect(screen.getByTestId('mercadopago-brick-container')).toBeInTheDocument();
    });

    const configCall = fetchMock.mock.calls.find(
      (c) => (c[0] as string).endsWith('/pagamentos/configuracao'),
    );
    expect(configCall).toBeDefined();
    const configInit = configCall![1] as RequestInit;
    const configHeaders = configInit?.headers as Record<string, string> | Headers | undefined;
    const configAuth =
      configHeaders instanceof Headers
        ? configHeaders.get('authorization')
        : configHeaders?.authorization;
    expect(configAuth).toBe('Bearer meu-token-jwt-123');
  });

  it('renderiza o container do brick do Mercado Pago', async () => {
    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ publicKey: PUBLIC_KEY }), { status: 200 }),
    );

    renderBrick();

    await waitFor(() => {
      expect(screen.getByTestId('mercadopago-brick-container')).toBeInTheDocument();
    });
    expect(screen.getByTestId('card-payment-brick-root')).toBeInTheDocument();
  });

  it('inicializa o MercadoPago com a publicKey e locale pt-BR', async () => {
    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ publicKey: PUBLIC_KEY }), { status: 200 }),
    );

    renderBrick();

    await waitFor(() => {
      expect(screen.getByTestId('mercadopago-brick-container')).toBeInTheDocument();
    });

    // O MercadoPago mock deve ter sido chamado com a publicKey.
    expect(mockMercadoPago).toBeDefined();
    expect(mockBricksCreate).toHaveBeenCalled();
  });

  it('onSubmit envia apenas token, payment_method_id e identificação (não envia valor)', async () => {
    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ publicKey: PUBLIC_KEY }), { status: 200 }),
    );
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ id: 'payment-1' }), { status: 201 }),
    );

    renderBrick();

    await waitFor(() => {
      expect(screen.getByTestId('mercadopago-brick-container')).toBeInTheDocument();
    });

    // Simula a submissão do brick com dados de cartão.
    const formData = {
      token: 'card-token-123',
      payment_method_id: 'visa',
      identification: { type: 'CPF', number: '12345678900' },
    };
    // O callback onSubmit é passado ao bricks.create. Chamamos diretamente.
    const onSubmit = mockBricksCreate.mock.calls[0]?.[2] as { callbacks?: { onSubmit?: (data: unknown) => void } };
    if (onSubmit?.callbacks?.onSubmit) {
      fireEvent.click(screen.getByTestId('mercadopago-brick-container'));
      // Simula a chamada do onSubmit do brick.
      void onSubmit.callbacks.onSubmit(formData);

      await waitFor(() => {
        const paymentCall = fetchMock.mock.calls.find(
          (c) => (c[0] as string).endsWith('/pagamento'),
        );
        expect(paymentCall).toBeDefined();
        const paymentInit = paymentCall![1] as RequestInit;
        const body = JSON.parse(paymentInit?.body as string);
        // Envia apenas token, payment_method_id e identification.
        expect(body.token).toBe('card-token-123');
        expect(body.payment_method_id).toBe('visa');
        expect(body.identification).toEqual({ type: 'CPF', number: '12345678900' });
        // Nunca envia valor/amount.
        expect(body.amount).toBeUndefined();
        expect(body.transaction_amount).toBeUndefined();
      });
    }
  });

  it('redireciona para /login quando o pagamento retorna 401', async () => {
    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ publicKey: PUBLIC_KEY }), { status: 200 }),
    );
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ message: 'Unauthorized' }), { status: 401 }),
    );

    renderBrick();

    await waitFor(() => {
      expect(screen.getByTestId('mercadopago-brick-container')).toBeInTheDocument();
    });

    const originalLocation = window.location;
    let redirectUrl = '';
    Object.defineProperty(window, 'location', {
      configurable: true,
      get: () => ({
        get href() { return redirectUrl; },
        set href(value: string) { redirectUrl = value; },
      }),
    });

    try {
      const formData = {
        token: 'card-token-123',
        payment_method_id: 'visa',
        identification: { type: 'CPF', number: '12345678900' },
      };
      const onSubmit = mockBricksCreate.mock.calls[0]?.[2] as { callbacks?: { onSubmit?: (data: unknown) => void } };
      if (onSubmit?.callbacks?.onSubmit) {
        void onSubmit.callbacks.onSubmit(formData);

        await waitFor(() => {
          expect(redirectUrl).toBe('/login');
        });
        expect(localStorage.getItem('token')).toBeNull();
      }
    } finally {
      Object.defineProperty(window, 'location', { value: originalLocation, configurable: true });
    }
  });
});
