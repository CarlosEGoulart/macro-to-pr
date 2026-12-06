import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CreditsBilling } from './CreditsBilling';
import { apiService } from '../auth/apiService';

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

function mockCreditApi() {
  vi.spyOn(apiService, 'request').mockImplementation((input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes('/credit-balance')) {
      return Promise.resolve(
        new Response(JSON.stringify({ data: { amount: 22 } }), { status: 200, headers: { 'Content-Type': 'application/json' } }),
      );
    }
    if (url.includes('/credit-orders')) {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            data: [{ id: 'co-1', status: 'AwaitingPayment', creditsAmount: 22, priceCents: 5000, createdAt: '2026-01-01T00:00:00Z', paidAt: null }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );
    }
    if (url.includes('/credit-movements')) {
      return Promise.resolve(
        new Response(JSON.stringify({ data: [] }), { status: 200, headers: { 'Content-Type': 'application/json' } }),
      );
    }
    return Promise.resolve(
      new Response(JSON.stringify({ data: [] }), { status: 200, headers: { 'Content-Type': 'application/json' } }),
    );
  });
}

function renderWithRouter(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter initialEntries={[path]}>
      <QueryClientProvider client={client}>
        <Routes>
          <Route path="/projects" element={<div data-testid="workspace-page" />} />
          <Route path="/creditos-faturamento" element={<div data-testid="creditos-page" />} />
        </Routes>
        <CreditsBilling />
      </QueryClientProvider>
    </MemoryRouter>
  );
}

describe('CreditsBilling — tela de créditos & faturamento (Tarefa 7)', () => {
  beforeEach(() => {
    localStorage.setItem('token', 'token-teste');
    vi.spyOn(apiService, 'developerProfile').mockResolvedValue({
      id: 'dev-1',
      name: 'Dev Teste',
      email: 'dev@test.com',
      avatarUrl: null,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('renderiza saldo disponível, pedido atual e botão continuar para pagamento', async () => {
    mockCreditApi();
    renderWithRouter('/creditos-faturamento');

    await waitFor(() => {
      expect(screen.getAllByText('Créditos & Faturamento').length).toBeGreaterThanOrEqual(1);
    });
    await waitFor(() => {
      expect(screen.getByText('Saldo disponível')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getAllByText('22 Créditos').length).toBeGreaterThanOrEqual(1);
    });
    await waitFor(() => {
      expect(screen.getByText('Pedido atual')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Continuar para pagamento/i })).toBeInTheDocument();
    });
  });

  it('status do pedido NÃO usa amarelo/amber (apenas azul, verde ou vermelho)', async () => {
    mockCreditApi();
    renderWithRouter('/creditos-faturamento');

    await waitFor(() => {
      expect(screen.getByText('Aguardando pagamento')).toBeInTheDocument();
    });
    const statusElement = screen.getByText('Aguardando pagamento');
    expect(statusElement).toHaveStyle({ color: 'rgb(97, 100, 241)' });
  });

  it('renderiza tabela de histórico com colunas DATA, DESCRIÇÃO, CRÉDITOS, SALDO, STATUS', async () => {
    mockCreditApi();
    renderWithRouter('/creditos-faturamento');

    await waitFor(() => {
      expect(screen.getByText('Histórico de Movimentações')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByText('DATA')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByText('DESCRIÇÃO')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByText('CRÉDITOS')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByText('SALDO')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByText('STATUS')).toBeInTheDocument();
    });
  });
});
