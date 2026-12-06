import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DevelopersList } from './DevelopersList';
import { apiService } from '../auth/apiService';
import App from '../../App.tsx';
import { useAuth } from '../../main.tsx';

vi.mock('../../main.tsx', () => ({
  useAuth: vi.fn(),
}));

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

const DEVELOPERS_FROM_API = {
  data: [
    {
      id: 'dev-1',
      email: 'ana@email.com',
      name: 'Ana Martins',
      role: 'Developer',
      createdAt: '2026-01-01T00:00:00Z',
      githubAccountId: 'gh-1',
    },
    {
      id: 'dev-2',
      email: 'carlos@email.com',
      name: 'Carlos Silva',
      role: 'Developer',
      createdAt: '2026-01-02T00:00:00Z',
      githubAccountId: 'gh-2',
    },
  ],
};

const DEVELOPERS_EMPTY = { data: [] };

function mockDevelopersApi(response: typeof DEVELOPERS_FROM_API | typeof DEVELOPERS_EMPTY) {
  vi.spyOn(apiService, 'request').mockImplementation((input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes('/developers')) {
      return Promise.resolve(
        new Response(JSON.stringify(response), { status: 200, headers: { 'Content-Type': 'application/json' } }),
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
          <Route path="/developers" element={<DevelopersList />} />
        </Routes>
      </QueryClientProvider>
    </MemoryRouter>
  );
}

describe('DevelopersList — tela de listagem de Desenvolvedores (Tarefa 3)', () => {
  beforeEach(() => {
    localStorage.setItem('token', 'token-teste');
    vi.spyOn(apiService, 'developerProfile').mockResolvedValue({
      id: 'admin-1',
      name: 'Admin Teste',
      email: 'admin@test.com',
      avatarUrl: null,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('renderiza título "Contas de Desenvolvedores" e subtítulo', async () => {
    mockDevelopersApi(DEVELOPERS_FROM_API);
    renderWithRouter('/developers');

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Contas de Desenvolvedores' })).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByText('Consulte informações básicas das Contas de Desenvolvedores para fins de suporte.')).toBeInTheDocument();
    });
  });

  it('exibe aviso read-only "Esta área é somente para consulta."', async () => {
    mockDevelopersApi(DEVELOPERS_FROM_API);
    renderWithRouter('/developers');

    await waitFor(() => {
      expect(screen.getByText('Esta área é somente para consulta.')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByText('O Administrador não pode alterar dados ou operar recursos em nome do Desenvolvedor.')).toBeInTheDocument();
    });
  });

  it('exibe campo de busca "Buscar por nome ou Conta GitHub"', async () => {
    mockDevelopersApi(DEVELOPERS_FROM_API);
    renderWithRouter('/developers');

    await waitFor(() => {
      expect(screen.getByPlaceholderText('Buscar por nome ou Conta GitHub')).toBeInTheDocument();
    });
  });

  it('exibe colunas DESENVOLVEDOR e CONTA GITHUB', async () => {
    mockDevelopersApi(DEVELOPERS_FROM_API);
    renderWithRouter('/developers');

    await waitFor(() => {
      expect(screen.getByText('DESENVOLVEDOR')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByText('CONTA GITHUB')).toBeInTheDocument();
    });
  });

  it('exibe linhas com avatar (iniciais), nome e conta GitHub (@login)', async () => {
    mockDevelopersApi(DEVELOPERS_FROM_API);
    renderWithRouter('/developers');

    await waitFor(() => {
      expect(screen.getByText('Ana Martins')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getAllByText('@ana-martins').length).toBeGreaterThanOrEqual(1);
    });
    await waitFor(() => {
      expect(screen.getByText('Carlos Silva')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getAllByText('@carlos-silva').length).toBeGreaterThanOrEqual(1);
    });
  });

  it('exibe estado vazio (array vazio) quando não há desenvolvedores', async () => {
    mockDevelopersApi(DEVELOPERS_EMPTY);
    renderWithRouter('/developers');

    await waitFor(() => {
      expect(screen.getByText('Nenhum desenvolvedor encontrado.')).toBeInTheDocument();
    });
  });

  it('exibe campos id, email, role e data de criação na tabela', async () => {
    mockDevelopersApi(DEVELOPERS_FROM_API);
    renderWithRouter('/developers');

    await waitFor(() => {
      expect(screen.getByText('DESENVOLVEDOR')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByText('CONTA GITHUB')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByText('ID')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByText('EMAIL')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByText('ROLE')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByText('CRIADO EM')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByText('dev-1')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByText('ana@email.com')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getAllByText('Developer').length).toBeGreaterThanOrEqual(1);
    });
    await waitFor(() => {
      expect(screen.getAllByText(/\d{2}\/\d{2}\/\d{4}/).length).toBeGreaterThanOrEqual(1);
    });
  });

  it('campo de busca tem rótulo acessível (aria-label)', async () => {
    mockDevelopersApi(DEVELOPERS_FROM_API);
    renderWithRouter('/developers');

    await waitFor(() => {
      expect(screen.getByLabelText('Buscar por nome ou Conta GitHub')).toBeInTheDocument();
    });
  });

  it('envia page e limit à API ao renderizar', async () => {
    const requestSpy = vi.spyOn(apiService, 'request').mockImplementation((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/developers')) {
        return Promise.resolve(
          new Response(JSON.stringify(DEVELOPERS_FROM_API), { status: 200, headers: { 'Content-Type': 'application/json' } }),
        );
      }
      return Promise.resolve(
        new Response(JSON.stringify({ data: [] }), { status: 200, headers: { 'Content-Type': 'application/json' } }),
      );
    });

    renderWithRouter('/developers');

    await waitFor(() => {
      expect(screen.getByText('Ana Martins')).toBeInTheDocument();
    });

    const developerCalls = requestSpy.mock.calls.filter((call) => String(call[0]).includes('/developers'));
    expect(developerCalls.length).toBeGreaterThan(0);
    const url = String(developerCalls[0][0]);
    expect(url).toContain('page=1');
    expect(url).toContain('limit=10');
  });

  it('navega para a próxima página e envia page=2 à API', async () => {
    const requestSpy = vi.spyOn(apiService, 'request').mockImplementation((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/developers')) {
        return Promise.resolve(
          new Response(JSON.stringify(DEVELOPERS_FROM_API), { status: 200, headers: { 'Content-Type': 'application/json' } }),
        );
      }
      return Promise.resolve(
        new Response(JSON.stringify({ data: [] }), { status: 200, headers: { 'Content-Type': 'application/json' } }),
      );
    });

    renderWithRouter('/developers');

    await waitFor(() => {
      expect(screen.getByText('Ana Martins')).toBeInTheDocument();
    });

    const btnProxima = screen.getByText('Próxima');
    fireEvent.click(btnProxima);

    await waitFor(() => {
      expect(screen.getByText('Página 2')).toBeInTheDocument();
    });

    const page2Calls = requestSpy.mock.calls.filter((call) => {
      const url = String(call[0]);
      return url.includes('/developers') && url.includes('page=2');
    });
    expect(page2Calls.length).toBeGreaterThan(0);
  });

  it('não permite navegar para página anterior quando está na página 1', async () => {
    mockDevelopersApi(DEVELOPERS_FROM_API);
    renderWithRouter('/developers');

    await waitFor(() => {
      expect(screen.getByText('Ana Martins')).toBeInTheDocument();
    });

    const btnAnterior = screen.getByText('Anterior');
    expect(btnAnterior).toBeDisabled();
  });

  it('renderiza mensagem de erro quando a API falha', async () => {
    vi.spyOn(apiService, 'listDevelopers').mockRejectedValue(new Error('Falha ao listar Desenvolvedores: 500'));
    renderWithRouter('/developers');

    await waitFor(() => {
      expect(screen.getByText('Falha ao listar Desenvolvedores: 500')).toBeInTheDocument();
    });
  });
});

function navigateTo(path: string) {
  window.history.pushState({}, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

function renderApp() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <App />
    </QueryClientProvider>
  );
}

// --- Proteção de rota (Tarefa 5 — CA2) ----------------------------------------
describe('App — proteção de rota /developers apenas para Admin (Tarefa 5)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.spyOn(apiService, 'listDevelopers').mockResolvedValue(DEVELOPERS_FROM_API.data);
    vi.mocked(useAuth).mockReturnValue({
      role: 'Admin',
      login: vi.fn(),
      logout: vi.fn(),
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('Admin consegue acessar /developers e vê a listagem', async () => {
    localStorage.setItem('token', 'token-teste');
    renderApp();
    navigateTo('/developers');

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Contas de Desenvolvedores' })).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByText('Ana Martins')).toBeInTheDocument();
    });
  });

  it('Desenvolvedor (não-Admin) é impedido de acessar /developers', async () => {
    vi.mocked(useAuth).mockReturnValue({
      role: 'Developer',
      login: vi.fn(),
      logout: vi.fn(),
    });
    localStorage.setItem('token', 'token-teste');
    renderApp();
    navigateTo('/developers');

    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Contas de Desenvolvedores' })).not.toBeInTheDocument();
    });
    expect(screen.queryByText('Ana Martins')).not.toBeInTheDocument();
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText(/Acesso negado/)).toBeInTheDocument();
  });

  it('sem role não exibe a listagem de desenvolvedores', async () => {
    vi.mocked(useAuth).mockReturnValue({
      role: null,
      login: vi.fn(),
      logout: vi.fn(),
    });
    renderApp();
    navigateTo('/developers');

    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Contas de Desenvolvedores' })).not.toBeInTheDocument();
    });
  });
});
