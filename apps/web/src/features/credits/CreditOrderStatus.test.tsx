import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { CreditOrderStatus } from './CreditOrderStatus';

// jsdom não fornece localStorage por padrão. Mockamos aqui para este arquivo
// ser autossuficiente (setupTests.ts apenas importa @testing-library/jest-dom).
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

const ORDER_AWAITING = {
  id: ORDER_ID,
  developerId: 'dev-1',
  packageId: 'pkg-1',
  creditsAmount: 100,
  priceCents: 4990,
  status: 'AwaitingPayment',
  external_reference: ORDER_ID,
  createdAt: '2026-11-30T00:00:00.000Z',
  paidAt: null,
};

const ORDER_NOT_PAID = {
  ...ORDER_AWAITING,
  status: 'NotPaid',
};

function renderCreditOrderStatus(orderId: string) {
  return render(
    <MemoryRouter>
      <CreditOrderStatus orderId={orderId} />
    </MemoryRouter>
  );
}

describe('CreditOrderStatus — CA2: confirmação ainda não recebida → Aguardando pagamento, saldo inalterado', () => {
  beforeEach(() => {
    localStorage.setItem('token', 'meu-token-jwt-123');
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ publicKey: PUBLIC_KEY }), { status: 200 }),
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('exibe "Aguardando pagamento" sem indicar que créditos foram adicionados ao Saldo', async () => {
    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ publicKey: PUBLIC_KEY }), { status: 200 }),
    );
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ data: ORDER_AWAITING }), { status: 200 }),
    );

    renderCreditOrderStatus(ORDER_ID);

    await waitFor(() => {
      expect(screen.getByText('Aguardando pagamento')).toBeInTheDocument();
    });

    // Nenhum crédito foi adicionado ao Saldo: não há exibição de "Saldo disponível" ou saldo alterado.
    expect(screen.queryByText(/saldo disponível/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/créditos? disponíveis/i)).not.toBeInTheDocument();

    // Verifica que GET /pagamentos/configuracao foi chamado com o token JWT.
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

    // Verifica que GET /credit-orders/:id foi chamado.
    const orderCall = fetchMock.mock.calls.find(
      (c) => (c[0] as string).endsWith(`/credit-orders/${ORDER_ID}`),
    );
    expect(orderCall).toBeDefined();
    const orderInit = orderCall![1] as RequestInit;
    expect(orderInit?.method).toBe('GET');
  });
});

describe('CreditOrderStatus — CA3: sessão expirada → redireciona login, depois retoma o Pedido automaticamente', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('redireciona para /login quando GET /pagamentos/configuracao retorna 401', async () => {
    localStorage.setItem('token', 'meu-token-jwt-123');
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ message: 'Unauthorized' }), { status: 401 }),
    );

    const fetchMock = vi.mocked(globalThis.fetch);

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
      renderCreditOrderStatus(ORDER_ID);

      await waitFor(() => {
        expect(redirectUrl).toBe('/login');
      });

      // O token deve ser limpo pelo obterPublicKey em 401.
      expect(localStorage.getItem('token')).toBeNull();
    } finally {
      Object.defineProperty(window, 'location', { value: originalLocation, configurable: true });
    }
  });

  it('carrega o Pedido automaticamente quando há token válido (retomada após login)', async () => {
    localStorage.setItem('token', 'meu-token-jwt-123');
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ message: 'Unauthorized' }), { status: 401 }),
    );
    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ publicKey: PUBLIC_KEY }), { status: 200 }),
    );
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ data: ORDER_AWAITING }), { status: 200 }),
    );

    renderCreditOrderStatus(ORDER_ID);

    await waitFor(() => {
      expect(screen.getByText('Aguardando pagamento')).toBeInTheDocument();
    });

    // Verifica que GET /pagamentos/configuracao enviou o token JWT.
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

    // Verifica que GET /credit-orders/:id foi chamado (o pedido foi retomado).
    const orderCall = fetchMock.mock.calls.find(
      (c) => (c[0] as string).endsWith(`/credit-orders/${ORDER_ID}`),
    );
    expect(orderCall).toBeDefined();
    const orderInit = orderCall![1] as RequestInit;
    expect(orderInit?.method).toBe('GET');
  });
});

describe('CreditOrderStatus — CA5: notificação na tela quando o Pedido está em Não pago', () => {
  beforeEach(() => {
    localStorage.setItem('token', 'meu-token-jwt-123');
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ publicKey: PUBLIC_KEY }), { status: 200 }),
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('exibe notificação "Não pago" quando o estado do Pedido é NotPaid', async () => {
    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ publicKey: PUBLIC_KEY }), { status: 200 }),
    );
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ data: ORDER_NOT_PAID }), { status: 200 }),
    );

    renderCreditOrderStatus(ORDER_ID);

    // O status exibe "Não pago".
    await waitFor(() => {
      expect(screen.getByTestId('order-status')).toHaveTextContent('Não pago');
    });

    // A notificação de "Não pago" é exibida na tela.
    expect(screen.getByTestId('notification-not-paid')).toBeInTheDocument();

    // Nenhum crédito adicionado ao Saldo: não há exibição de saldo disponível.
    expect(screen.queryByText(/saldo disponível/i)).not.toBeInTheDocument();
  });
});
