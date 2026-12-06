import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { apiService, API_BASE_URL, ApiError } from './apiService';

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

const API_URL = 'http://localhost:3000/api';

function authorizationDe(init: RequestInit | undefined): string | null {
  return (init?.headers as Headers | undefined)?.get('authorization') ?? null;
}

describe('apiService — conectar ao backend real (base URL)', () => {
  beforeEach(() => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 200 }));
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('prefixa caminhos relativos com API_BASE_URL (http://localhost:3000)', async () => {
    const fetchMock = vi.mocked(globalThis.fetch);
    localStorage.setItem('token', 'meu-token-123');

    await apiService.request('/projects');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe('http://localhost:3000/projects');
  });

  it('não duplica o prefixo quando já recebe uma URL absoluta', async () => {
    const fetchMock = vi.mocked(globalThis.fetch);
    localStorage.setItem('token', 'meu-token-123');

    await apiService.request(`${API_URL}/projects`);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe(`${API_URL}/projects`);
  });
});

describe('apiService — CA5: token Bearer em toda chamada', () => {
  beforeEach(() => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 200 }));
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('envia Authorization: Bearer <token> lido do localStorage em toda chamada à API', async () => {
    const fetchMock = vi.mocked(globalThis.fetch);
    localStorage.setItem('token', 'meu-token-123');

    await apiService.request(`${API_URL}/demands`);
    await apiService.request(`${API_URL}/tasks/1`, { method: 'PATCH' });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(authorizationDe(fetchMock.mock.calls[0][1])).toBe('Bearer meu-token-123');
    expect(authorizationDe(fetchMock.mock.calls[1][1])).toBe('Bearer meu-token-123');
  });

  it('usa o token vigente no localStorage no momento de cada chamada', async () => {
    const fetchMock = vi.mocked(globalThis.fetch);
    localStorage.setItem('token', 'token-a');

    await apiService.request(`${API_URL}/x`);
    localStorage.setItem('token', 'token-b');
    await apiService.request(`${API_URL}/y`);

    expect(authorizationDe(fetchMock.mock.calls[0][1])).toBe('Bearer token-a');
    expect(authorizationDe(fetchMock.mock.calls[1][1])).toBe('Bearer token-b');
  });

  it('não envia Authorization quando não há token no localStorage', async () => {
    const fetchMock = vi.mocked(globalThis.fetch);
    localStorage.removeItem('token');

    await apiService.request(`${API_URL}/demands`);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(authorizationDe(fetchMock.mock.calls[0][1])).toBeNull();
  });
});

describe('apiService — developerProfile', () => {
  beforeEach(() => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ data: { id: 'dev-1', name: 'Ana', email: 'ana@test.com', avatarUrl: 'https://avatar.png' } }), { status: 200 }),
    );
    localStorage.setItem('token', 'token-dev-1');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('chama GET /developer/me com Authorization: Bearer <token>', async () => {
    const fetchMock = vi.mocked(globalThis.fetch);

    await apiService.developerProfile();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe(`${API_BASE_URL}/developer/me`);
    const init = fetchMock.mock.calls[0][1];
    expect(authorizationDe(init)).toBe('Bearer token-dev-1');
  });

  it('retorna os dados do desenvolvedor', async () => {
    const profile = await apiService.developerProfile();
    expect(profile).toEqual({
      id: 'dev-1',
      name: 'Ana',
      email: 'ana@test.com',
      avatarUrl: 'https://avatar.png',
    });
  });
});

describe('apiService — CA6: 401 limpa token e redireciona para login', () => {
  const originalLocation = window.location;
  const locationMock = { href: originalLocation.href };

  beforeEach(() => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 401 }));
    localStorage.setItem('token', 'token-expirado');
    locationMock.href = originalLocation.href;
    Object.defineProperty(window, 'location', {
      configurable: true,
      get: () => locationMock,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    Object.defineProperty(window, 'location', { value: originalLocation, configurable: true });
  });

  it('remove o token do localStorage e redireciona para /login quando a API responde 401', async () => {
    await apiService.request(`${API_URL}/x`);

    expect(localStorage.getItem('token')).toBeNull();
    expect(locationMock.href).toContain('/login');
  });
});

describe('apiService — Plano de Tarefas (generatePlan, getPlans, approvePlan, rejectPlan)', () => {
  beforeEach(() => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ id: 'plan-1', demandId: 'demand-1', status: 'Generated' }), { status: 200 }),
    );
    localStorage.setItem('token', 'token-plano-1');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  describe('generatePlan', () => {
    it('chama POST /demands/:demandId/plans com Authorization: Bearer <token>', async () => {
      const fetchMock = vi.mocked(globalThis.fetch);

      await apiService.generatePlan('demand-1');

      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(fetchMock.mock.calls[0][0]).toBe(`${API_BASE_URL}/demands/demand-1/plans`);
      const init = fetchMock.mock.calls[0][1];
      expect(init?.method).toBe('POST');
      expect(authorizationDe(init)).toBe('Bearer token-plano-1');
    });

    it('lança ApiError quando a resposta não é ok', async () => {
      const fetchMock = vi.mocked(globalThis.fetch);
      fetchMock.mockResolvedValue(new Response(null, { status: 400 }));

      await expect(apiService.generatePlan('demand-1')).rejects.toThrow(ApiError);
    });
  });

  describe('getPlans', () => {
    it('chama GET /demands/:demandId/plans com Authorization: Bearer <token>', async () => {
      const fetchMock = vi.mocked(globalThis.fetch);

      await apiService.getPlans('demand-1');

      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(fetchMock.mock.calls[0][0]).toBe(`${API_BASE_URL}/demands/demand-1/plans`);
      const init = fetchMock.mock.calls[0][1];
      expect(init?.method).toBe('GET');
      expect(authorizationDe(init)).toBe('Bearer token-plano-1');
    });

    it('lança ApiError quando a resposta não é ok', async () => {
      const fetchMock = vi.mocked(globalThis.fetch);
      fetchMock.mockResolvedValue(new Response(null, { status: 500 }));

      await expect(apiService.getPlans('demand-1')).rejects.toThrow(ApiError);
    });
  });

  describe('approvePlan', () => {
    it('chama PATCH /plans/:planId/approve com Authorization: Bearer <token>', async () => {
      const fetchMock = vi.mocked(globalThis.fetch);

      await apiService.approvePlan('plan-1');

      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(fetchMock.mock.calls[0][0]).toBe(`${API_BASE_URL}/plans/plan-1/approve`);
      const init = fetchMock.mock.calls[0][1];
      expect(init?.method).toBe('PATCH');
      expect(authorizationDe(init)).toBe('Bearer token-plano-1');
    });

    it('lança ApiError quando a resposta não é ok', async () => {
      const fetchMock = vi.mocked(globalThis.fetch);
      fetchMock.mockResolvedValue(new Response(null, { status: 403 }));

      await expect(apiService.approvePlan('plan-1')).rejects.toThrow(ApiError);
    });
  });

  describe('rejectPlan', () => {
    it('chama PATCH /plans/:planId/reject com corpo { rejectionReason } e Authorization: Bearer <token>', async () => {
      const fetchMock = vi.mocked(globalThis.fetch);

      await apiService.rejectPlan('plan-1', 'motivo-da-rejeicao');

      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(fetchMock.mock.calls[0][0]).toBe(`${API_BASE_URL}/plans/plan-1/reject`);
      const init = fetchMock.mock.calls[0][1];
      expect(init?.method).toBe('PATCH');
      expect(authorizationDe(init)).toBe('Bearer token-plano-1');
      expect((init?.headers as Headers | undefined)?.get('content-type')).toBe('application/json');
      expect(JSON.parse(init?.body as string)).toEqual({
        rejectionReason: 'motivo-da-rejeicao',
      });
    });

    it('lança ApiError quando o backend retorna 400 (ex.: motivo não enviado)', async () => {
      const fetchMock = vi.mocked(globalThis.fetch);
      fetchMock.mockResolvedValue(
        new Response(JSON.stringify({ message: 'rejectionReason é obrigatório' }), { status: 400 })
      );

      await expect(apiService.rejectPlan('plan-1', 'qualquer motivo')).rejects.toThrow(ApiError);
    });
  });
});

describe('apiService — generatePullRequestFinal (US10)', () => {
  beforeEach(() => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ data: { githubPrNumber: 42, githubPrUrl: 'https://github.com/owner/repo/pull/42' } }), { status: 201 }),
    );
    localStorage.setItem('token', 'token-gerar-pr-1');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('chama POST /demands/:id/gerar-pr com Authorization: Bearer <token>', async () => {
    const fetchMock = vi.mocked(globalThis.fetch);

    await apiService.generatePullRequestFinal('dem-1');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe(`${API_BASE_URL}/demands/dem-1/gerar-pr`);
    const init = fetchMock.mock.calls[0][1];
    expect(init?.method).toBe('POST');
    expect(authorizationDe(init)).toBe('Bearer token-gerar-pr-1');
    expect((init?.headers as Headers | undefined)?.get('content-type')).toBe('application/json');
  });

  it('retorna { githubPrNumber, githubPrUrl } quando a criação tem sucesso (CA1/CA3)', async () => {
    const result = await apiService.generatePullRequestFinal('dem-1');
    expect(result).toEqual({ githubPrNumber: 42, githubPrUrl: 'https://github.com/owner/repo/pull/42' });
  });

  it('lança ApiError com status 403 quando a demanda não pertence ao desenvolvedor (CA6)', async () => {
    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ message: 'Você não tem permissão para gerar o PR desta demanda.' }), { status: 403 })
    );

    const err = await apiService.generatePullRequestFinal('dem-2').catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).status).toBe(403);
  });

  it('lança ApiError com status 400 e lista tarefasImpedidoras quando há tarefas sem resultado aprovado (CA2)', async () => {
    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          message: 'Não é possível gerar o Pull Request: existem tarefas sem resultado de execução aprovado.',
          tarefasImpedidoras: [{ id: 'task-1', title: 'Tarefa 1' }, { id: 'task-3', title: 'Tarefa 3' }],
        }),
        { status: 400 }
      )
    );

    const err = await apiService.generatePullRequestFinal('dem-1').catch((e) => e) as ApiError;
    expect(err.status).toBe(400);
    expect(err.message).toContain('tarefas sem resultado');
  });

  it('lança ApiError com status 400 e failureReason quando o repositório está indisponível (CA5)', async () => {
    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          message: 'Não foi possível criar o Pull Request no Repositório associado.',
          failureReason: 'GitHub API indisponível: repositório sem acesso.',
        }),
        { status: 400 }
      )
    );

    const err = await apiService.generatePullRequestFinal('dem-1').catch((e) => e) as ApiError;
    expect(err.status).toBe(400);
    expect(err.message).toContain('Não foi possível criar o Pull Request');
  });
});
