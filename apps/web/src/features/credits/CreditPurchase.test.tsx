import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CreditPurchase } from './CreditPurchase';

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

const PACKAGES = [
  { id: 'pkg-1', name: 'Pacote Básico', creditsAmount: 100, priceCents: 4990, active: true },
  { id: 'pkg-2', name: 'Pacote Pro', creditsAmount: 500, priceCents: 19990, active: true },
  { id: 'pkg-3', name: 'Pacote Inativo', creditsAmount: 10, priceCents: 990, active: false },
];

const CREATED_ORDER = {
  id: 'order-1',
  developerId: 'dev-1',
  packageId: 'pkg-1',
  creditsAmount: 100,
  priceCents: 4990,
  status: 'AwaitingPayment',
  createdAt: '2026-11-30T00:00:00.000Z',
  paidAt: null,
};

function renderWithProviders() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <MemoryRouter>
      <QueryClientProvider client={queryClient}>
        <CreditPurchase />
      </QueryClientProvider>
    </MemoryRouter>
  );
}

describe('CreditPurchase — CA1: escolha de pacote ativo e confirmação até Aguardando pagamento', () => {
  beforeEach(() => {
    localStorage.setItem('token', 'meu-token-jwt-123');
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ data: PACKAGES }), { status: 200 }),
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('renderiza a lista de pacotes ativos (excluindo o inativo)', async () => {
    renderWithProviders();

    await waitFor(() => {
      expect(screen.getByTestId('package-pkg-1')).toBeInTheDocument();
      expect(screen.getByText('Pacote Básico')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByTestId('package-pkg-2')).toBeInTheDocument();
      expect(screen.getByText('Pacote Pro')).toBeInTheDocument();
    });
    // O pacote inativo não deve aparecer na lista.
    expect(screen.queryByTestId('package-pkg-3')).not.toBeInTheDocument();
  });

  it('chama POST /credit-orders com o packageId escolhido e o token JWT, e exibe "Aguardando pagamento"', async () => {
    const fetchMock = vi.mocked(globalThis.fetch);
    // O primeiro fetch é a listagem de pacotes; o segundo (após confirmar) é a criação do pedido.
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ data: PACKAGES }), { status: 200 }),
    );
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ data: CREATED_ORDER }), { status: 201 }),
    );

    renderWithProviders();

    // Escolhe o pacote "Pacote Básico" (pkg-1).
    await waitFor(() => {
      expect(screen.getByTestId('package-pkg-1')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('package-pkg-1'));

    // Confirma a compra.
    fireEvent.click(screen.getByTestId('btn-confirmar-compra'));

    // Aguarda a criação do pedido e a exibição do status "Aguardando pagamento".
    await waitFor(() => {
      expect(screen.getByTestId('order-status')).toBeInTheDocument();
      expect(screen.getByText('Aguardando pagamento')).toBeInTheDocument();
    });

    // Verifica que a listagem de pacotes foi chamada (GET /credit-packages).
    const listCall = fetchMock.mock.calls[0];
    expect(listCall[0]).toBe('http://localhost:3000/credit-packages');
    expect((listCall[1] as RequestInit | undefined)?.method).toBe('GET');

    // Verifica que a criação do pedido foi chamada com o packageId escolhido e o token JWT.
    const createCall = fetchMock.mock.calls.find(
      (c) => (c[0] as string).endsWith('/credit-orders'),
    );
    expect(createCall).toBeDefined();
    const init = createCall![1] as RequestInit;
    expect(init?.method).toBe('POST');
    expect((init?.headers as Headers | undefined)?.get('authorization')).toBe('Bearer meu-token-jwt-123');
    expect(JSON.parse(init?.body as string)).toEqual({ packageId: 'pkg-1' });

    // Verifica os dados do pedido exibidos na tela de confirmação.
    await waitFor(() => {
      expect(screen.getByTestId('order-credits')).toHaveTextContent('100');
      expect(screen.getByTestId('order-price')).toHaveTextContent('4990');
    });
    expect(screen.queryByTestId('credit-purchase-error')).not.toBeInTheDocument();
  });

  it('não chama POST /credit-orders quando nenhum pacote foi selecionado', async () => {
    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ data: PACKAGES }), { status: 200 }),
    );

    renderWithProviders();

    await waitFor(() => {
      expect(screen.getByTestId('package-pkg-1')).toBeInTheDocument();
    });

    // Clica em confirmar sem selecionar nenhum pacote.
    fireEvent.click(screen.getByTestId('btn-confirmar-compra'));

    // Nenhuma chamada de criação de pedido deve ocorrer.
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1); // apenas a listagem
    });
    expect(screen.getByTestId('btn-confirmar-compra')).toBeDisabled();
  });
});
