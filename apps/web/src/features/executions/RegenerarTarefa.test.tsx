import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RegenerarTarefa } from './RegenerarTarefa';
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

const DEV_ID = 'dev-1';
const TASK_ID = 'task-1';

const apiBase = 'http://localhost:3000';

function lastFetchCall(): { url: string; init: RequestInit | undefined } | null {
  const fetchMock = vi.mocked(globalThis.fetch);
  if (fetchMock.mock.calls.length === 0) return null;
  const last = fetchMock.mock.calls[fetchMock.mock.calls.length - 1];
  return { url: String(last[0]), init: last[1] };
}

function mockFetchOk(status: number, body: unknown) {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }),
  );
}

function mockFetchError(status: number, message: string) {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(JSON.stringify({ message }), { status, headers: { 'content-type': 'application/json' } }),
  );
}

describe('RegenerarTarefa — CA1-CA5', () => {
  beforeEach(() => {
    localStorage.setItem('token', 'token-teste');
    vi.spyOn(apiService, 'developerProfile').mockResolvedValue({
      id: DEV_ID,
      name: 'Dev Teste',
      email: 'dev@test.com',
      avatarUrl: null,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  function renderScreen(path: string) {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(
      <MemoryRouter initialEntries={[path]}>
        <QueryClientProvider client={client}>
          <Routes>
            <Route path="/tarefas/:id/regenerar" element={<RegenerarTarefa />} />
          </Routes>
        </QueryClientProvider>
      </MemoryRouter>
    );
  }

  it('CA1 — chama POST /tarefas/:id/regenerar e exibe sucesso quando a tentativa é iniciada', async () => {
    mockFetchOk(201, { data: { id: 'attempt-1', taskId: TASK_ID, status: 'Executing', startedAt: '2026-01-01T00:00:00Z', creditConsumed: 1 } });

    renderScreen(`/tarefas/${TASK_ID}/regenerar`);

    // Título e seleção de tarefa
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Regenerar Tarefa/i })).toBeInTheDocument();
    });

    // Botão de solicitar regeneração
    const btn = await waitFor(() => screen.getByRole('button', { name: /Solicitar Regenera/i }));
    fireEvent.click(btn);

    await waitFor(() => {
      const call = lastFetchCall();
      expect(call).not.toBeNull();
      expect(call!.url).toBe(`${apiBase}/tarefas/${TASK_ID}/regenerar`);
      expect(call!.init?.method).toBe('POST');
      const auth = (call!.init?.headers as Headers)?.get('authorization');
      expect(auth).toBe('Bearer token-teste');
    });

    // Exibe mensagem de sucesso (via data-testid para evitar múltiplos elementos)
    await waitFor(() => {
      expect(screen.getByTestId('msg-sucesso')).toBeInTheDocument();
    });
  });

  it('CA3 — exibe erro quando a tarefa não possui resultado rejeitado', async () => {
    mockFetchError(400, 'Regeneração impedida: não há resultado rejeitado para esta tarefa.');

    renderScreen(`/tarefas/${TASK_ID}/regenerar`);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Regenerar Tarefa/i })).toBeInTheDocument();
    });

    const btn = await waitFor(() => screen.getByRole('button', { name: /Solicitar Regenera/i }));
    fireEvent.click(btn);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
      expect(screen.getByText(/não há resultado rejeitado/i)).toBeInTheDocument();
    });
  });

  it('CA4 — exibe erro de saldo insuficiente', async () => {
    mockFetchError(400, 'Saldo insuficiente para iniciar a execução. São necessários 1 crédito.');

    renderScreen(`/tarefas/${TASK_ID}/regenerar`);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Regenerar Tarefa/i })).toBeInTheDocument();
    });

    const btn = await waitFor(() => screen.getByRole('button', { name: /Solicitar Regenera/i }));
    fireEvent.click(btn);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
      expect(screen.getByText(/saldo insuficiente/i)).toBeInTheDocument();
    });
  });

  it('CA5 — exibe erro de permissão quando a tarefa pertence a outro desenvolvedor', async () => {
    mockFetchError(403, 'Você não tem permissão para executar esta tarefa.');

    renderScreen(`/tarefas/${TASK_ID}/regenerar`);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Regenerar Tarefa/i })).toBeInTheDocument();
    });

    const btn = await waitFor(() => screen.getByRole('button', { name: /Solicitar Regenera/i }));
    fireEvent.click(btn);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
      expect(screen.getByText(/não tem permissão/i)).toBeInTheDocument();
    });
  });
});
