import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReviewResult } from './ReviewResult';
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

const DEMAND_FOR_REVIEW = {
  id: 'dem-1',
  title: 'Implementar login',
  description: 'Criar tela de login com OAuth GitHub',
  type: 'feature',
  priority: 'high',
  status: 'InExecution',
  project: {
    id: 'proj-1',
    name: 'Projeto Alpha',
    repository: { id: 'repo-1', name: 'alpha-repo', fullName: 'owner/alpha-repo' },
  },
  createdAt: '2026-01-01T00:00:00Z',
};

const TASK_FOR_REVIEW = {
  id: 'task-1',
  title: 'Configurar ambiente de desenvolvimento',
  description: 'Instalar dependências e configurar o ambiente.',
  demandId: 'dem-1',
  planId: 'plan-1',
  status: 'AwaitingDecision',
  order: 1,
  createdAt: '2026-01-02T00:00:00Z',
  updatedAt: '2026-01-02T00:00:00Z',
  dependencies: [],
  executionAttempts: [
    {
      id: 'attempt-1',
      taskId: 'task-1',
      status: 'CompletedWithResult',
      startedAt: '2026-01-03T00:00:00Z',
      finishedAt: '2026-01-03T01:00:00Z',
      failureReason: null,
      creditConsumed: true,
      creditRefunded: false,
      result: {
        id: 'result-1',
        executionAttemptId: 'attempt-1',
        diff: { files: { 'src/App.tsx': 'const x = 1;' } },
        filesChanged: ['src/App.tsx'],
        summary: 'Adiciona componente de login',
        decision: null,
        decisionReason: null,
        decidedAt: null,
        createdAt: '2026-01-03T02:00:00Z',
      },
    },
  ],
};

function renderWithRouter(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter initialEntries={[path]}>
      <QueryClientProvider client={client}>
        <Routes>
          <Route path="/projects" element={<div data-testid="workspace-page" />} />
          <Route path="/demands/:id" element={<div data-testid="demand-detail-page" />} />
          <Route path="/revisao-resultado/:demandId/:taskId" element={<ReviewResult />} />
        </Routes>
      </QueryClientProvider>
    </MemoryRouter>
  );
}

describe('ReviewResult — tela de revisão de resultado (Tarefa 7)', () => {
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

  const PLANS_WITH_TASK = [
    {
      id: 'plan-1',
      demandId: 'dem-1',
      status: 'Approved',
      rejectionReason: null,
      createdAt: '2026-01-02T00:00:00Z',
      updatedAt: '2026-01-02T00:00:00Z',
      tasks: [TASK_FOR_REVIEW],
    },
  ];

  it('renderiza link de voltar, header com badge e chips de metadados', async () => {
    vi.spyOn(apiService, 'getDemandById').mockResolvedValue(DEMAND_FOR_REVIEW);
    vi.spyOn(apiService, 'getPlans').mockResolvedValue(PLANS_WITH_TASK);

    renderWithRouter('/revisao-resultado/dem-1/task-1');

    await waitFor(() => {
      expect(screen.getByText('Voltar ao Workspace')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByText('Implementar login')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByText('Projeto Alpha')).toBeInTheDocument();
    });
  });

  it('renderiza separação de papéis: resultado da execução e decisão de revisão', async () => {
    vi.spyOn(apiService, 'getDemandById').mockResolvedValue(DEMAND_FOR_REVIEW);
    vi.spyOn(apiService, 'getPlans').mockResolvedValue(PLANS_WITH_TASK);

    renderWithRouter('/revisao-resultado/dem-1/task-1');

    await waitFor(() => {
      expect(screen.getByText('Resultado da Execução')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByText('Decisão de Revisão')).toBeInTheDocument();
    });
  });

  it('renderiza grid com diff do resultado', async () => {
    vi.spyOn(apiService, 'getDemandById').mockResolvedValue(DEMAND_FOR_REVIEW);
    vi.spyOn(apiService, 'getPlans').mockResolvedValue(PLANS_WITH_TASK);

    renderWithRouter('/revisao-resultado/dem-1/task-1');

    await waitFor(() => {
      expect(screen.getByText('src/App.tsx')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByText('const x = 1;')).toBeInTheDocument();
    });
  });

  it('renderiza botões Aprovar e Rejeitar para decisão', async () => {
    vi.spyOn(apiService, 'getDemandById').mockResolvedValue(DEMAND_FOR_REVIEW);
    vi.spyOn(apiService, 'getPlans').mockResolvedValue(PLANS_WITH_TASK);

    renderWithRouter('/revisao-resultado/dem-1/task-1');

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Aprovar/i })).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Rejeitar/i })).toBeInTheDocument();
    });
  });

  it('renderiza histórico da tarefa', async () => {
    vi.spyOn(apiService, 'getDemandById').mockResolvedValue(DEMAND_FOR_REVIEW);
    vi.spyOn(apiService, 'getPlans').mockResolvedValue(PLANS_WITH_TASK);

    renderWithRouter('/revisao-resultado/dem-1/task-1');

    await waitFor(() => {
      expect(screen.getByText('Histórico da Tarefa')).toBeInTheDocument();
    });
  });
});
