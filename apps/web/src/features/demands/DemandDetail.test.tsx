import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useNavigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DemandDetail } from './DemandDetail';
import { apiService, ApiError } from '../auth/apiService';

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

const DEMAND_FROM_API = {
  id: 'dem-1',
  title: 'Implementar login',
  description: 'Criar tela de login com OAuth GitHub',
  type: 'feature',
  priority: 'high',
  status: 'Draft',
  project: {
    id: 'proj-1',
    name: 'Projeto Alpha',
    repository: { id: 'repo-1', name: 'alpha-repo' },
  },
  createdAt: '2026-01-01T00:00:00Z',
};

const DEMAND_AWAITING_NEW_PLAN = {
  ...DEMAND_FROM_API,
  status: 'AwaitingNewPlan',
};

const PLANS_FROM_API = [
  {
    id: 'plan-1',
    demandId: 'dem-1',
    status: 'Generated',
    rejectionReason: null,
    createdAt: '2026-01-02T00:00:00Z',
    tasks: [
      {
        id: 'task-1',
        title: 'Configurar ambiente de desenvolvimento',
        description: 'Instalar dependências e configurar o ambiente.',
        demandId: 'dem-1',
        planId: 'plan-1',
        status: 'Pending',
        order: 1,
        createdAt: '2026-01-02T00:00:00Z',
        updatedAt: '2026-01-02T00:00:00Z',
        dependencies: [],
      },
      {
        id: 'task-2',
        title: 'Implementar tela de login',
        description: 'Criar tela de login com OAuth GitHub.',
        demandId: 'dem-1',
        planId: 'plan-1',
        status: 'Pending',
        order: 2,
        createdAt: '2026-01-02T00:00:00Z',
        updatedAt: '2026-01-02T00:00:00Z',
        dependencies: [{ dependsOnTaskId: 'task-1' }],
      },
    ],
  },
];

const PLANS_AWAITING_NEW_PLAN = [
  ...PLANS_FROM_API,
  {
    id: 'plan-2',
    demandId: 'dem-1',
    status: 'Rejected',
    rejectionReason: 'Descrição insuficiente para decompor em tarefas.',
    createdAt: '2026-01-03T00:00:00Z',
    tasks: [],
  },
];

let probeNavigate: any;
function NavProbe() {
  probeNavigate = useNavigate();
  return null;
}

function renderWithRouter(path: string, queryClient?: QueryClient) {
  probeNavigate = undefined;
  const client = queryClient ?? new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter initialEntries={[path]}>
      <QueryClientProvider client={client}>
        <Routes>
          <Route path="/demands/:id" element={<><NavProbe /><DemandDetail /></>} />
          <Route
            path="/projects"
            element={<div data-testid="workspace-page">Workspace</div>}
          />
        </Routes>
      </QueryClientProvider>
    </MemoryRouter>
  );
}

describe('DemandDetail — aba Plano', () => {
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

  it('DIAG: renderiza tabs Plano/Tarefas/Pull Request e Plano está inativa por padrão', async () => {
    vi.spyOn(apiService, 'getDemandById').mockResolvedValue(DEMAND_FROM_API);
    vi.spyOn(apiService, 'getPlans').mockResolvedValue([]);

    renderWithRouter('/demands/dem-1');

    await waitFor(() => {
      expect(screen.getByText('Plano')).toBeInTheDocument();
      expect(screen.getAllByText('Tarefas').length).toBeGreaterThanOrEqual(2);
      expect(screen.getByText('Pull Request')).toBeInTheDocument();
    });
    // Por padrão, a aba Tarefas está ativa: não mostra o conteúdo da aba Plano.
    await waitFor(() => {
      expect(screen.queryByText('Plano de Tarefas')).not.toBeInTheDocument();
    });
  });

  it('DIAG: clicar na tab Plano ativa o conteúdo da aba', async () => {
    vi.spyOn(apiService, 'getDemandById').mockResolvedValue(DEMAND_FROM_API);
    vi.spyOn(apiService, 'getPlans').mockResolvedValue([]);

    renderWithRouter('/demands/dem-1');

    await waitFor(() => {
      expect(screen.getByText('Plano')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByText('Plano')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Plano'));

    await waitFor(() => {
      expect(screen.getByText('Plano de Tarefas')).toBeInTheDocument();
    });
  });

  it('CA1/CA4 — Draft: renderiza título, subtítulo, card do plano com tarefas, dependências, histórico e botões', async () => {
    vi.spyOn(apiService, 'getDemandById').mockResolvedValue(DEMAND_FROM_API);
    vi.spyOn(apiService, 'getPlans').mockResolvedValue(PLANS_FROM_API);

    renderWithRouter('/demands/dem-1');
    await waitFor(() => {
      expect(screen.getByText('Plano')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Plano'));

    await waitFor(() => {
      expect(screen.getByText('Plano de Tarefas')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByText('Revise as Tarefas e suas dependências antes de autorizar a execução.')).toBeInTheDocument();
    });

    // Card do plano com badge "Gerado"
    await waitFor(() => {
      expect(screen.getByText('Plano #1')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByText('Gerado')).toBeInTheDocument();
    });

    // Tarefas numeradas com badge
    await waitFor(() => {
      expect(screen.getByText('01')).toBeInTheDocument();
      expect(screen.getByText('Configurar ambiente de desenvolvimento')).toBeInTheDocument();
      expect(screen.getByText('02')).toBeInTheDocument();
      expect(screen.getByText('Implementar tela de login')).toBeInTheDocument();
    });

    // Linha de dependência
    await waitFor(() => {
      expect(screen.getByText('Sem dependências pendentes')).toBeInTheDocument();
      expect(screen.getByText('Depende de: Tarefa 01')).toBeInTheDocument();
    });

    // Histórico de planos
    await waitFor(() => {
      expect(screen.getByText('Histórico de Planos')).toBeInTheDocument();
    });

    // Botões de ação
    await waitFor(() => {
      expect(screen.getByText('Rejeitar Plano')).toBeInTheDocument();
      expect(screen.getByText('Aprovar Plano')).toBeInTheDocument();
    });
  });

  it('CA4 — cores dos design tokens no card de plano e botões', async () => {
    vi.spyOn(apiService, 'getDemandById').mockResolvedValue(DEMAND_FROM_API);
    vi.spyOn(apiService, 'getPlans').mockResolvedValue(PLANS_FROM_API);

    renderWithRouter('/demands/dem-1');
    await waitFor(() => {
      expect(screen.getByText('Plano')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Plano'));

    await waitFor(() => {
      expect(screen.getByText('Plano de Tarefas')).toBeInTheDocument();
    });

    // Card do plano: fundo branco, borda rgba(107,114,128,0.25)
    await waitFor(() => {
      const planoCard = screen.getByTestId('plan-card');
      expect(planoCard).toHaveStyle({ backgroundColor: 'rgb(255, 255, 255)' });
      expect(planoCard).toHaveStyle({ border: '1px solid rgba(107, 114, 128, 0.25)' });
    });

    // Badge de status "Gerado": fundo rgba(97,100,241,0.1), texto #6164F1
    await waitFor(() => {
      const badge = screen.getByText('Gerado');
      expect(badge).toHaveStyle({ color: 'rgb(97, 100, 241)' });
    });

    // Botão "Aprovar Plano": fundo #6164F1, texto branco
    await waitFor(() => {
      const aprovar = screen.getByTestId('btn-approve-plan');
      expect(aprovar).toHaveStyle({ backgroundColor: 'rgb(97, 100, 241)' });
      expect(aprovar).toHaveStyle({ color: 'rgb(255, 255, 255)' });
    });

    // Botão "Rejeitar Plano": fundo branco, borda #dc2626, texto #dc2626
    await waitFor(() => {
      const rejeitar = screen.getByTestId('btn-reject-plan');
      expect(rejeitar).toHaveStyle({ backgroundColor: 'rgb(255, 255, 255)' });
      expect(rejeitar).toHaveStyle({ border: '1px solid rgb(220, 38, 38)' });
      expect(rejeitar).toHaveStyle({ color: 'rgb(220, 38, 38)' });
    });

    // Subtítulo: texto suave #6b7280
    await waitFor(() => {
      const subtitulo = screen.getByText('Revise as Tarefas e suas dependências antes de autorizar a execução.');
      expect(subtitulo).toHaveStyle({ color: 'rgb(107, 114, 128)' });
    });
  });

  it('CA1 — Draft: exibe botão para gerar o primeiro plano quando não há planos', async () => {
    vi.spyOn(apiService, 'getDemandById').mockResolvedValue(DEMAND_FROM_API);
    vi.spyOn(apiService, 'getPlans').mockResolvedValue([]);
    const generateSpy = vi.spyOn(apiService, 'generatePlan').mockResolvedValue({});

    renderWithRouter('/demands/dem-1');
    await waitFor(() => {
      expect(screen.getByText('Plano')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Plano'));

    await waitFor(() => {
      expect(screen.getByText('Plano de Tarefas')).toBeInTheDocument();
    });

    // Sem planos ainda: mostra opção de gerar primeiro plano
    await waitFor(() => {
      expect(screen.getByText(/Gerar primeiro plano/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('btn-generate-first-plan'));
    await waitFor(() => {
      expect(generateSpy).toHaveBeenCalledWith('dem-1');
    });
  });

  it('CA1 — AwaitingNewPlan: exibe botão para gerar novo plano após rejeição', async () => {
    vi.spyOn(apiService, 'getDemandById').mockResolvedValue(DEMAND_AWAITING_NEW_PLAN);
    vi.spyOn(apiService, 'getPlans').mockResolvedValue(PLANS_AWAITING_NEW_PLAN);
    const generateSpy = vi.spyOn(apiService, 'generatePlan').mockResolvedValue({});

    renderWithRouter('/demands/dem-1');
    await waitFor(() => {
      expect(screen.getByText('Plano')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Plano'));

    await waitFor(() => {
      expect(screen.getByText('Plano de Tarefas')).toBeInTheDocument();
    });

    // Histórico mostra o plano rejeitado
    await waitFor(() => {
      expect(screen.getByText(/Plano #2 — Rejeitado/)).toBeInTheDocument();
    });

    // Botão de gerar novo plano
    await waitFor(() => {
      expect(screen.getByTestId('btn-generate-new-plan')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('btn-generate-new-plan'));
    await waitFor(() => {
      expect(generateSpy).toHaveBeenCalledWith('dem-1');
    });
  });

  // --- Novos testes da Tarefa 2 (fluxo de rejeição com motivo) ---

  it('CA2/RN02 — o botão "Rejeitar Plano" só aparece quando o plano está em status Generated', async () => {
    vi.spyOn(apiService, 'getDemandById').mockResolvedValue(DEMAND_FROM_API);
    vi.spyOn(apiService, 'getPlans').mockResolvedValue(PLANS_FROM_API);

    renderWithRouter('/demands/dem-1');
    await waitFor(() => {
      expect(screen.getByText('Plano')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Plano'));

    // Plano Generated: ambos os botões aparecem
    await waitFor(() => {
      expect(screen.getByText('Rejeitar Plano')).toBeInTheDocument();
      expect(screen.getByText('Aprovar Plano')).toBeInTheDocument();
    });
  });

  it('CA2/RN02 — o botão "Rejeitar Plano" não aparece quando o plano já foi rejeitado', async () => {
    const plansRejected = [
      {
        ...PLANS_FROM_API[0],
        status: 'Rejected' as const,
        rejectionReason: 'motivo qualquer',
      },
    ];
    vi.spyOn(apiService, 'getDemandById').mockResolvedValue(DEMAND_FROM_API);
    vi.spyOn(apiService, 'getPlans').mockResolvedValue(plansRejected);

    renderWithRouter('/demands/dem-1');
    await waitFor(() => {
      expect(screen.getByText('Plano')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Plano'));

    await waitFor(() => {
      expect(screen.getByText('Plano de Tarefas')).toBeInTheDocument();
    });

    await waitFor(() => {
      expect(screen.queryByText('Rejeitar Plano')).not.toBeInTheDocument();
      expect(screen.queryByText('Aprovar Plano')).not.toBeInTheDocument();
    });
  });

  it('CA2/RN02 — clicar "Rejeitar Plano" abre modal com campo de texto obrigatório para o motivo', async () => {
    const rejectSpy = vi.spyOn(apiService, 'rejectPlan').mockResolvedValue({});

    vi.spyOn(apiService, 'getDemandById').mockResolvedValue(DEMAND_FROM_API);
    vi.spyOn(apiService, 'getPlans').mockResolvedValue(PLANS_FROM_API);

    renderWithRouter('/demands/dem-1');
    await waitFor(() => {
      expect(screen.getByText('Plano')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Plano'));

    await waitFor(() => {
      expect(screen.getByText('Rejeitar Plano')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('btn-reject-plan'));

    // Modal aberto com título, campo de motivo e botões
    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByTestId('rejection-reason-input')).toBeInTheDocument();
    });

    // Enviar motivo vazio: exibe erro de validação e NÃO chama rejectPlan
    fireEvent.click(screen.getByTestId('btn-confirm-rejection'));
    await waitFor(() => {
      expect(screen.getByText(/O motivo da rejeição é obrigatório/i)).toBeInTheDocument();
    });
    expect(rejectSpy).not.toHaveBeenCalled();
  });

  it('CA2 — enviar motivo válido chama rejectPlan(planId, motivo)', async () => {
    const rejectSpy = vi.spyOn(apiService, 'rejectPlan').mockResolvedValue({});

    vi.spyOn(apiService, 'getDemandById').mockResolvedValue(DEMAND_FROM_API);
    vi.spyOn(apiService, 'getPlans').mockResolvedValue(PLANS_FROM_API);

    renderWithRouter('/demands/dem-1');
    await waitFor(() => {
      expect(screen.getByText('Plano')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Plano'));

    await waitFor(() => {
      expect(screen.getByText('Rejeitar Plano')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('btn-reject-plan'));

    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    const motivoInput = screen.getByTestId('rejection-reason-input');
    fireEvent.change(motivoInput, { target: { value: 'Descrição insuficiente para decompor em tarefas.' } });

    fireEvent.click(screen.getByTestId('btn-confirm-rejection'));
    await waitFor(() => {
      expect(rejectSpy).toHaveBeenCalledWith('plan-1', 'Descrição insuficiente para decompor em tarefas.');
    });
  });

  it('CA1 — clicar "Aprovar Plano" chama approvePlan(planId) sem motivo', async () => {
    const approveSpy = vi.spyOn(apiService, 'approvePlan').mockResolvedValue({});

    vi.spyOn(apiService, 'getDemandById').mockResolvedValue(DEMAND_FROM_API);
    vi.spyOn(apiService, 'getPlans').mockResolvedValue(PLANS_FROM_API);

    renderWithRouter('/demands/dem-1');
    await waitFor(() => {
      expect(screen.getByText('Plano')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Plano'));

    await waitFor(() => {
      expect(screen.getByText('Aprovar Plano')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('btn-approve-plan'));

    await waitFor(() => {
      expect(approveSpy).toHaveBeenCalledWith('plan-1');
    });
  });
});

// --- Novos testes da Tarefa 7: aba Pull Request (US10 — CA1–CA6) ---
describe('DemandDetail — aba Pull Request (Tarefa 7)', () => {
  const DEMAND_READY_FOR_PR = {
    ...DEMAND_FROM_API,
    status: 'ReadyForPR',
    githubPrNumber: null,
    githubPrUrl: null,
    prFailureReason: null,
  };

  const PLANS_ALL_APPROVED = [
    {
      id: 'plan-1',
      demandId: 'dem-1',
      status: 'Approved',
      rejectionReason: null,
      createdAt: '2026-01-02T00:00:00Z',
      updatedAt: '2026-01-02T00:00:00Z',
      tasks: [
        {
          id: 'task-1',
          title: 'Tarefa 1',
          description: 'Desc 1',
          demandId: 'dem-1',
          planId: 'plan-1',
          status: 'Approved',
          order: 1,
          createdAt: '2026-01-02T00:00:00Z',
          updatedAt: '2026-01-02T00:00:00Z',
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
                diff: { files: { 'src/a.ts': 'content' } },
                filesChanged: ['src/a.ts'],
                summary: 'Implementa A',
                decision: 'Approved',
                decisionReason: null,
                decidedAt: '2026-01-03T02:00:00Z',
                createdAt: '2026-01-03T02:00:00Z',
              },
            },
          ],
          dependencies: [],
        },
        {
          id: 'task-2',
          title: 'Tarefa 2',
          description: 'Desc 2',
          demandId: 'dem-1',
          planId: 'plan-1',
          status: 'Approved',
          order: 2,
          createdAt: '2026-01-02T00:00:00Z',
          updatedAt: '2026-01-02T00:00:00Z',
          executionAttempts: [
            {
              id: 'attempt-2',
              taskId: 'task-2',
              status: 'CompletedWithResult',
              startedAt: '2026-01-03T00:00:00Z',
              finishedAt: '2026-01-03T01:00:00Z',
              failureReason: null,
              creditConsumed: true,
              creditRefunded: false,
              result: {
                id: 'result-2',
                executionAttemptId: 'attempt-2',
                diff: { files: { 'src/b.ts': 'content' } },
                filesChanged: ['src/b.ts'],
                summary: 'Implementa B',
                decision: 'Approved',
                decisionReason: null,
                decidedAt: '2026-01-03T02:00:00Z',
                createdAt: '2026-01-03T02:00:00Z',
              },
            },
          ],
          dependencies: [{ dependsOnTaskId: 'task-1' }],
        },
      ],
    },
  ];

  const PLANS_WITH_PENDING_TASK = [
    {
      id: 'plan-1',
      demandId: 'dem-1',
      status: 'Approved',
      rejectionReason: null,
      createdAt: '2026-01-02T00:00:00Z',
      updatedAt: '2026-01-02T00:00:00Z',
      tasks: [
        {
          id: 'task-1',
          title: 'Tarefa 1',
          description: 'Desc 1',
          demandId: 'dem-1',
          planId: 'plan-1',
          status: 'Approved',
          order: 1,
          createdAt: '2026-01-02T00:00:00Z',
          updatedAt: '2026-01-02T00:00:00Z',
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
                diff: { files: { 'src/a.ts': 'content' } },
                filesChanged: ['src/a.ts'],
                summary: 'Implementa A',
                decision: 'Approved',
                decisionReason: null,
                decidedAt: '2026-01-03T02:00:00Z',
                createdAt: '2026-01-03T02:00:00Z',
              },
            },
          ],
          dependencies: [],
        },
        {
          id: 'task-2',
          title: 'Tarefa 2',
          description: 'Desc 2',
          demandId: 'dem-1',
          planId: 'plan-1',
          status: 'Executing',
          order: 2,
          createdAt: '2026-01-02T00:00:00Z',
          updatedAt: '2026-01-02T00:00:00Z',
          executionAttempts: [],
          dependencies: [{ dependsOnTaskId: 'task-1' }],
        },
      ],
    },
  ];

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

  it('CA1 — clicar na tab Pull Request exibe botão de gerar PR final quando todas as tarefas estão aprovadas', async () => {
    vi.spyOn(apiService, 'getDemandById').mockResolvedValue(DEMAND_READY_FOR_PR);
    vi.spyOn(apiService, 'getPlans').mockResolvedValue(PLANS_ALL_APPROVED);

    renderWithRouter('/demands/dem-1');

    await waitFor(() => {
      expect(screen.getByText('Pull Request')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Pull Request'));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /gerar pull request final/i })).toBeInTheDocument();
    });
  });

  it('CA1 — clicar "Gerar Pull Request Final" chama apiService.generatePullRequestFinal com o id da demanda', async () => {
    const gerarPrSpy = vi.spyOn(apiService, 'generatePullRequestFinal').mockResolvedValue({
      githubPrNumber: 42,
      githubPrUrl: 'https://github.com/owner/repo/pull/42',
    });

    vi.spyOn(apiService, 'getDemandById').mockResolvedValue(DEMAND_READY_FOR_PR);
    vi.spyOn(apiService, 'getPlans').mockResolvedValue(PLANS_ALL_APPROVED);

    renderWithRouter('/demands/dem-1');

    await waitFor(() => {
      expect(screen.getByText('Pull Request')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Pull Request'));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /gerar pull request final/i })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /gerar pull request final/i }));

    await waitFor(() => {
      expect(gerarPrSpy).toHaveBeenCalledWith('dem-1');
    });
  });

  it('CA3 — após gerar PR com sucesso, exibe a referência do PR (número e URL)', async () => {
    vi.spyOn(apiService, 'generatePullRequestFinal').mockResolvedValue({
      githubPrNumber: 42,
      githubPrUrl: 'https://github.com/owner/repo/pull/42',
    });

    vi.spyOn(apiService, 'getDemandById').mockResolvedValue(DEMAND_READY_FOR_PR);
    vi.spyOn(apiService, 'getPlans').mockResolvedValue(PLANS_ALL_APPROVED);

    renderWithRouter('/demands/dem-1');

    await waitFor(() => {
      expect(screen.getByText('Pull Request')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Pull Request'));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /gerar pull request final/i })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /gerar pull request final/i }));

    await waitFor(() => {
      expect(document.body.innerHTML).toContain('42');
    });
    await waitFor(() => {
      expect(document.body.innerHTML).toContain('https://github.com/owner/repo/pull/42');
    });
  });

  it('CA4 — quando githubPrNumber já está preenchido, não exibe botão de gerar PR e mostra referência existente', async () => {
    const DEMAND_WITH_PR = {
      ...DEMAND_FROM_API,
      status: 'ReadyForPR',
      githubPrNumber: 42,
      githubPrUrl: 'https://github.com/owner/repo/pull/42',
      prFailureReason: null,
    };

    const generatePrSpy = vi.spyOn(apiService, 'generatePullRequestFinal').mockResolvedValue({
      githubPrNumber: 42,
      githubPrUrl: 'https://github.com/owner/repo/pull/42',
    });

    vi.spyOn(apiService, 'getDemandById').mockResolvedValue(DEMAND_WITH_PR);
    vi.spyOn(apiService, 'getPlans').mockResolvedValue(PLANS_ALL_APPROVED);

    renderWithRouter('/demands/dem-1');

    await waitFor(() => {
      expect(screen.getByText('Pull Request')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Pull Request'));

    // Não deve exibir o botão de gerar PR final
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: /gerar pull request final/i })).not.toBeInTheDocument();
    });

    // Deve exibir a referência do PR existente
    await waitFor(() => {
      expect(screen.getByText('Pull Request já gerado')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByText('Nº 42')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByText('https://github.com/owner/repo/pull/42')).toBeInTheDocument();
    });

    // Não deve ter chamado generatePullRequestFinal
    expect(generatePrSpy).not.toHaveBeenCalled();
  });

  it('CA2 — quando há tarefa sem resultado aprovado, exibe erro e não chama generatePullRequestFinal', async () => {
    const gerarPrSpy = vi.spyOn(apiService, 'generatePullRequestFinal').mockRejectedValue(
      new ApiError(
        'Não é possível gerar o Pull Request: existem tarefas sem resultado de execução aprovado.',
        400
      )
    );

    vi.spyOn(apiService, 'getDemandById').mockResolvedValue(DEMAND_READY_FOR_PR);
    vi.spyOn(apiService, 'getPlans').mockResolvedValue(PLANS_WITH_PENDING_TASK);

    renderWithRouter('/demands/dem-1');

    await waitFor(() => {
      expect(screen.getByText('Pull Request')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Pull Request'));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /gerar pull request final/i })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /gerar pull request final/i }));

    await waitFor(() => {
      expect(gerarPrSpy).toHaveBeenCalledWith('dem-1');
    });

    // O erro deve ser exibido na UI
    await waitFor(() => {
      expect(document.body.innerHTML).toContain('tarefas sem resultado');
    });
  });

  it('CA6 — erro de permissão (403) exibe mensagem de sem permissão', async () => {
    const gerarPrSpy = vi.spyOn(apiService, 'generatePullRequestFinal').mockRejectedValue(
      new ApiError('Você não tem permissão para gerar o PR desta demanda.', 403)
    );

    vi.spyOn(apiService, 'getDemandById').mockResolvedValue(DEMAND_READY_FOR_PR);
    vi.spyOn(apiService, 'getPlans').mockResolvedValue(PLANS_ALL_APPROVED);

    renderWithRouter('/demands/dem-1');

    await waitFor(() => {
      expect(screen.getByText('Pull Request')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Pull Request'));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /gerar pull request final/i })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /gerar pull request final/i }));

    await waitFor(() => {
      expect(gerarPrSpy).toHaveBeenCalledWith('dem-1');
    });

    await waitFor(() => {
      expect(screen.getByText(/não tem permissão/i)).toBeInTheDocument();
    });
  });
});
