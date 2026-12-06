import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DeveloperDetail } from './DeveloperDetail';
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

const DEVELOPER_BASIC = {
  id: 'dev-1',
  email: 'ana@email.com',
  name: 'Ana Martins',
  role: 'Developer',
  createdAt: '2026-01-01T00:00:00Z',
};

function mockGetDeveloperById(response: typeof DEVELOPER_BASIC | null, status: number = 200) {
  vi.spyOn(apiService, 'getDeveloperById').mockImplementation(async (id: string) => {
    if (status !== 200 || response === null) {
      const error: any = new Error(`Falha ao buscar Desenvolvedor: ${status}`);
      error.status = status;
      throw error;
    }
    return Promise.resolve(response);
  });
}

function renderWithRouter(id: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter initialEntries={[`/developers/${id}`]}>
      <QueryClientProvider client={client}>
        <Routes>
          <Route path="/developers/:id" element={<DeveloperDetail />} />
          <Route path="/developers" element={<div>Listagem</div>} />
        </Routes>
      </QueryClientProvider>
    </MemoryRouter>
  );
}

describe('DeveloperDetail — tela de detalhe do Desenvolvedor (Tarefa 4)', () => {
  beforeEach(() => {
    localStorage.setItem('token', 'token-teste');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('renderiza título "Detalhe do Desenvolvedor"', async () => {
    mockGetDeveloperById(DEVELOPER_BASIC);
    renderWithRouter('dev-1');

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Detalhe do Desenvolvedor' })).toBeInTheDocument();
    });
  });

  it('exibe campos básicos: id, email, nome, role, data de criação', async () => {
    mockGetDeveloperById(DEVELOPER_BASIC);
    renderWithRouter('dev-1');

    await waitFor(() => {
      expect(screen.getByText('dev-1')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByText('ana@email.com')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByText('Ana Martins')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByText('Developer')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getAllByText(/\d{2}\/\d{2}\/\d{4}/).length).toBeGreaterThanOrEqual(1);
    });
  });

  it('NÃO exibe access token', async () => {
    mockGetDeveloperById(DEVELOPER_BASIC);
    renderWithRouter('dev-1');

    await waitFor(() => {
      expect(screen.getByText('Ana Martins')).toBeInTheDocument();
    });
    expect(screen.queryByText(/access token/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/access_token/i)).not.toBeInTheDocument();
  });

  it('NÃO exibe githubAccountId', async () => {
    mockGetDeveloperById(DEVELOPER_BASIC);
    renderWithRouter('dev-1');

    await waitFor(() => {
      expect(screen.getByText('Ana Martins')).toBeInTheDocument();
    });
    expect(screen.queryByText(/githubAccountId/i)).not.toBeInTheDocument();
  });

  it('NÃO exibe repositórios', async () => {
    mockGetDeveloperById(DEVELOPER_BASIC);
    renderWithRouter('dev-1');

    await waitFor(() => {
      expect(screen.getByText('Ana Martins')).toBeInTheDocument();
    });
    expect(screen.queryByText(/repositório/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/repositories/i)).not.toBeInTheDocument();
  });

  it('NÃO exibe demandas', async () => {
    mockGetDeveloperById(DEVELOPER_BASIC);
    renderWithRouter('dev-1');

    await waitFor(() => {
      expect(screen.getByText('Ana Martins')).toBeInTheDocument();
    });
    // O conteúdo do detalhe (dentro de <main>) não deve conter demandas.
    // O Sidebar tem um link de navegação "Detalhe da Demanda", que está fora de <main>.
    const main = document.querySelector('main');
    const mainText = (main?.textContent ?? '').toLowerCase();
    expect(mainText).not.toContain('demanda');
    expect(mainText).not.toContain('repositório');
  });

  it('exibe aviso read-only "Esta área é somente para consulta."', async () => {
    mockGetDeveloperById(DEVELOPER_BASIC);
    renderWithRouter('dev-1');

    await waitFor(() => {
      expect(screen.getByText('Esta área é somente para consulta.')).toBeInTheDocument();
    });
  });

  it('chama a API com o ID correto (GET /developers/:id)', async () => {
    const requestSpy = vi.spyOn(apiService, 'request').mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/developers/dev-1')) {
        return Promise.resolve(
          new Response(JSON.stringify({ data: DEVELOPER_BASIC }), { status: 200, headers: { 'Content-Type': 'application/json' } }),
        );
      }
      return Promise.resolve(
        new Response(JSON.stringify({ data: [] }), { status: 200, headers: { 'Content-Type': 'application/json' } }),
      );
    });

    renderWithRouter('dev-1');

    await waitFor(() => {
      expect(screen.getByText('Ana Martins')).toBeInTheDocument();
    });

    const detailCalls = requestSpy.mock.calls.filter((call) => String(call[0]).includes('/developers/dev-1'));
    expect(detailCalls.length).toBeGreaterThan(0);
  });

  it('renderiza mensagem de erro quando o desenvolvedor não é encontrado (404)', async () => {
    mockGetDeveloperById(null, 404);
    renderWithRouter('dev-1');

    await waitFor(() => {
      expect(screen.getByText(/Falha ao buscar Desenvolvedor: 404/)).toBeInTheDocument();
    });
  });

  it('renderiza mensagem de erro quando a API falha', async () => {
    vi.spyOn(apiService, 'getDeveloperById').mockRejectedValue(new Error('Falha ao buscar Desenvolvedor: 500'));
    renderWithRouter('dev-1');

    await waitFor(() => {
      expect(screen.getByText('Falha ao buscar Desenvolvedor: 500')).toBeInTheDocument();
    });
  });
});
