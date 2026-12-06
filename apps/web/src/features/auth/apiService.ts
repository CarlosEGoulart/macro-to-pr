export const API_BASE_URL = 'http://localhost:3000';

export type ApiInit = RequestInit;

/**
 * DTO de uma conta de Desenvolvedor (campos básicos de identificação).
 * Compartilhado entre o detalhe (DeveloperDetail) e a listagem (DevelopersList).
 * Não expõe access token, githubAccountId, repositórios nem demandas (CA3).
 */
export type DeveloperDto = {
  id: string;
  email: string;
  name: string;
  role: string;
  createdAt: string;
};

// ID do cliente GitHub OAuth (configurado no backend). Usado para iniciar o fluxo de autorização.
export const GITHUB_CLIENT_ID = import.meta.env.VITE_GITHUB_CLIENT_ID ?? '';

/**
 * Erro de API com o status HTTP da resposta. Permite distinguir falhas de
 * negócio (400, 401, 403, etc.) de erros de rede (sem resposta do servidor,
 * `status` igual a `null`).
 */
export class ApiError extends Error {
  readonly status: number | null;

  constructor(message: string, status: number | null = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export const apiService = {
  /**
   * Único ponto de entrada para todas as chamadas à API do front (CA5).
   * Lê o token de `localStorage` a cada chamada e o envia no cabeçalho
   * `Authorization: Bearer <token>`. Quando não há token, nenhum cabeçalho
   * de autenticação é adicionado.
   * Caminhos relativos (ex.: '/projects') são prefixados com API_BASE_URL
   * para apontar ao backend real. URLs absolutas são enviadas como estão.
   */
  async request(input: RequestInfo | URL, init: ApiInit = {}): Promise<Response> {
    const token = localStorage.getItem('token');
    const headers = new Headers(init.headers ?? {});
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    let resolvedInput: RequestInfo | URL = input;
    if (typeof input === 'string' && input.startsWith('/')) {
      resolvedInput = `${API_BASE_URL}${input}`;
    }
    const response = await fetch(resolvedInput, { ...init, headers });
    if (response.status === 401) {
      // CA6: token expirado/revogado — limpa o token e leva de volta ao login, em um lugar só.
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return response;
  },

  /**
   * Inicia o fluxo de autorização OAuth com o GitHub.
   *
   * Navega o navegador de nível superior para o backend, que redireciona para
   * a página de autorização do GitHub. Usamos navigation direta (`window.location`)
   * em vez de `fetch` porque o GitHub não responde com o cabeçalho
   * `Access-Control-Allow-Origin`, o que bloquearia uma requisição cross-origin.
   */
  async authGitHub(): Promise<void> {
    window.location.href = `${API_BASE_URL}/auth/github`;
  },

  /**
   * Trata o callback do GitHub OAuth: troca o código de autorização por um token
   * JWT e grava o token no localStorage.
   */
  async handleGitHubCallback(code: string): Promise<void> {
    const response = await fetch(`${API_BASE_URL}/auth/github/callback?code=${code}`, {
      method: 'POST',
    });
    if (!response.ok) {
      throw new Error('Falha ao trocar código por token');
    }
    const data = await response.json();
    if (data.token) {
      localStorage.setItem('token', data.token);
    }
  },

  /**
   * Lista contas de Desenvolvedores (GET /developers) com paginação e busca.
   * Envia o token de localStorage no cabeçalho Authorization: Bearer via request().
   * dto: { page?, limit?, q? } — page/limit para paginação, q para busca por email/nome.
   * Retorna DeveloperDto[] (campos básicos: id, email, name, role, createdAt).
   * Lança ApiError quando a resposta não é ok (400, 401, 403, etc.) ou erro de rede.
   */
  async listDevelopers(dto: { page?: number; limit?: number; q?: string }): Promise<DeveloperDto[]> {
    const params = new URLSearchParams();
    if (dto.page !== undefined) params.set('page', String(dto.page));
    if (dto.limit !== undefined) params.set('limit', String(dto.limit));
    if (dto.q !== undefined) params.set('q', dto.q);
    const path = `/developers${params.toString() ? `?${params.toString()}` : ''}`;

    let response: Response;
    try {
      response = await this.request(path, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });
    } catch {
      throw new ApiError(
        'Erro de conexão com o servidor. Verifique sua internet e tente novamente.',
        null,
      );
    }
    if (!response.ok) {
      let message: string;
      try {
        const body = await response.json();
        message = typeof body?.message === 'string' ? body.message : `Falha ao listar Desenvolvedores: ${response.status}`;
      } catch {
        message = `Falha ao listar Desenvolvedores: ${response.status}`;
      }
      throw new ApiError(message, response.status);
    }
    const { data } = await response.json();
    return data;
  },

  /**
   * Busca uma conta específica de Desenvolvedor (GET /developers/:id).
   * Retorna apenas campos básicos (id, email, name, role, createdAt).
   * NÃO expõe access token, githubAccountId, repositórios nem demandas (CA3).
   * Lança ApiError quando a resposta não é ok (400, 401, 403, 404, etc.) ou erro de rede.
   */
  async getDeveloperById(id: string): Promise<DeveloperDto> {
    let response: Response;
    try {
      response = await this.request(`/developers/${id}`);
    } catch {
      throw new ApiError(
        'Erro de conexão com o servidor. Verifique sua internet e tente novamente.',
        null,
      );
    }
    if (!response.ok) {
      let message: string;
      try {
        const body = await response.json();
        message = typeof body?.message === 'string' ? body.message : `Falha ao buscar Desenvolvedor: ${response.status}`;
      } catch {
        message = `Falha ao buscar Desenvolvedor: ${response.status}`;
      }
      throw new ApiError(message, response.status);
    }
    const { data } = await response.json();
    return data;
  },

  /**
   * Busca o perfil do desenvolvedor autenticado (GET /developer/me).
   * Envia o token de localStorage no cabeçalho Authorization: Bearer.
   */
  async developerProfile(): Promise<{
    id: string;
    name: string;
    email: string;
    avatarUrl: string | null;
  }> {
    const response = await this.request('/developer/me');
    if (!response.ok) {
      throw new Error(`Falha ao buscar perfil do desenvolvedor: ${response.status}`);
    }
    const { data } = await response.json();
    return data;
  },

  /**
   * Cria uma Demanda (POST /demands).
   * Envia o token de localStorage no cabeçalho Authorization: Bearer via request().
   * CA1: com dados válidos retorna o objeto completo (incluindo o `id` gerado).
   * CA2: com dados obrigatórios ausentes, o backend responde 400 e o front exibe o campo.
   * Lança erro quando response.ok for false (400, 403, 500, etc.).
   */
  async createDemand(data: {
    title: string;
    description: string;
    type: string;
    priority: string;
    projectId: string;
  }): Promise<{
    id: string;
    title: string;
    description: string;
    type: string;
    priority: string;
    projectId: string;
  }> {
    let response: Response;
    try {
      response = await this.request('/demands', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
    } catch {
      // Rede: a requisição falhou antes de obter resposta do servidor.
      throw new ApiError(
        'Erro de conexão com o servidor. Verifique sua internet e tente novamente.',
        null
      );
    }
    if (!response.ok) {
      // CA2/CA3: lança com a mensagem do corpo (400, 401, 403, etc. distinguidos pelo status).
      let message: string;
      try {
        const body = await response.json();
        message = typeof body?.message === 'string' ? body.message : `Falha ao criar Demanda: ${response.status}`;
      } catch {
        message = `Falha ao criar Demanda: ${response.status}`;
      }
      throw new ApiError(message, response.status);
    }
    return response.json();
  },

  /**
   * Cria um Projeto (POST /projects).
   * Envia o token de localStorage no cabeçalho Authorization: Bearer via request().
   */
  async createProject(data: { name: string; repositoryId: string }): Promise<Response> {
    return this.request('/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  },

  /**
   * Re-sincroniza os repositórios do GitHub do desenvolvedor autenticado
   * (POST /repositories/sync).
   * Envia o token de localStorage no cabeçalho Authorization: Bearer via request().
   * Retorna { synced: number, repositories: Repository[] } em caso de sucesso.
   * Lança ApiError quando a resposta não é ok (400, 401, etc.) ou erro de rede.
   */
  async syncRepositories(): Promise<{
    synced: number;
    repositories: Array<{
      id: string;
      name: string;
      fullName: string;
      githubAccountId: string;
    }>;
  }> {
    let response: Response;
    try {
      response = await this.request('/projects/repositories/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
    } catch {
      // Rede: a requisição falhou antes de obter resposta do servidor.
      throw new ApiError(
        'Erro de conexão com o servidor. Verifique sua internet e tente novamente.',
        null,
      );
    }
    if (!response.ok) {
      let message: string;
      try {
        const body = await response.json();
        message =
          typeof body?.message === 'string'
            ? body.message
            : `Falha ao sincronizar repositórios: ${response.status}`;
      } catch {
        message = `Falha ao sincronizar repositórios: ${response.status}`;
      }
      throw new ApiError(message, response.status);
    }
    const { data } = await response.json();
    return data;
  },

  /**
   * Busca uma Demanda pelo id (GET /demands/:id).
   * Envia o token de localStorage no cabeçalho Authorization: Bearer via request().
   * Lança erro quando response.ok for false (401, 404, etc.).
   */
  async getDemandById(id: string): Promise<{
    id: string;
    title: string;
    description: string;
    type: string;
    priority: string;
    status: string;
    project: { id: string; name: string; repository: { id: string; name: string } };
    createdAt: string;
  }> {
    let response: Response;
    try {
      response = await this.request(`/demands/${id}`);
    } catch {
      throw new ApiError(
        'Erro de conexão com o servidor. Verifique sua internet e tente novamente.',
        null
      );
    }
    if (!response.ok) {
      let message: string;
      try {
        const body = await response.json();
        message = typeof body?.message === 'string' ? body.message : `Falha ao buscar Demanda: ${response.status}`;
      } catch {
        message = `Falha ao buscar Demanda: ${response.status}`;
      }
      throw new ApiError(message, response.status);
    }
    const { data } = await response.json();
    return data;
  },

  /**
   * Gera um Plano de Tarefas para a Demanda (POST /demands/:id/plans).
   * Envia o token de localStorage no cabeçalho Authorization: Bearer via request().
   * Lança ApiError quando a resposta não é ok (400, 401, 403, 404, etc.) ou erro de rede.
   */
  async generatePlan(demandId: string): Promise<unknown> {
    let response: Response;
    try {
      response = await this.request(`/demands/${demandId}/plans`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
    } catch {
      // Rede: a requisição falhou antes de obter resposta do servidor.
      throw new ApiError(
        'Erro de conexão com o servidor. Verifique sua internet e tente novamente.',
        null,
      );
    }
    if (!response.ok) {
      let message: string;
      try {
        const body = await response.json();
        message =
          typeof body?.message === 'string'
            ? body.message
            : `Falha ao gerar Plano de Tarefas: ${response.status}`;
      } catch {
        message = `Falha ao gerar Plano de Tarefas: ${response.status}`;
      }
      throw new ApiError(message, response.status);
    }
    return response.json();
  },

  /**
   * Lista os Planos de Tarefas de uma Demanda (GET /demands/:id/plans),
   * incluindo históricos rejeitados, para exibir o "Histórico de Planos".
   * Envia o token de localStorage no cabeçalho Authorization: Bearer via request().
   * Lança ApiError quando a resposta não é ok ou erro de rede.
   */
  async getPlans(demandId: string): Promise<unknown> {
    let response: Response;
    try {
      response = await this.request(`/demands/${demandId}/plans`, {
        method: 'GET',
      });
    } catch {
      throw new ApiError(
        'Erro de conexão com o servidor. Verifique sua internet e tente novamente.',
        null,
      );
    }
    if (!response.ok) {
      let message: string;
      try {
        const body = await response.json();
        message =
          typeof body?.message === 'string'
            ? body.message
            : `Falha ao buscar Planos: ${response.status}`;
      } catch {
        message = `Falha ao buscar Planos: ${response.status}`;
      }
      throw new ApiError(message, response.status);
    }
    return response.json();
  },

  /**
   * Aprova um Plano de Tarefas (PATCH /plans/:id/approve).
   * Envia o token de localStorage no cabeçalho Authorization: Bearer via request().
   * Lança ApiError quando a resposta não é ok ou erro de rede.
   */
  async approvePlan(planId: string): Promise<unknown> {
    let response: Response;
    try {
      response = await this.request(`/plans/${planId}/approve`, {
        method: 'PATCH',
      });
    } catch {
      throw new ApiError(
        'Erro de conexão com o servidor. Verifique sua internet e tente novamente.',
        null,
      );
    }
    if (!response.ok) {
      let message: string;
      try {
        const body = await response.json();
        message =
          typeof body?.message === 'string'
            ? body.message
            : `Falha ao aprovar Plano: ${response.status}`;
      } catch {
        message = `Falha ao aprovar Plano: ${response.status}`;
      }
      throw new ApiError(message, response.status);
    }
    return response.json();
  },

  /**
   * Solicita a regeneração de uma Tarefa (POST /tarefas/:id/regenerar).
   * Envia o token de localStorage no cabeçalho Authorization: Bearer via request().
   * O corpo da requisição é vazio (RegenerarTarefaDto).
   * Lança ApiError quando a resposta não é ok (400: sem resultado rejeitado ou saldo insuficiente;
   * 403: sem permissão) ou erro de rede.
   */
  async regenerarTarefa(taskId: string): Promise<{
    id: string;
    taskId: string;
    status: string;
    startedAt: string;
    creditConsumed: number;
  }> {
    let response: Response;
    try {
      response = await this.request(`/tarefas/${taskId}/regenerar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
    } catch {
      throw new ApiError(
        'Erro de conexão com o servidor. Verifique sua internet e tente novamente.',
        null,
      );
    }
    if (!response.ok) {
      let message: string;
      try {
        const body = await response.json();
        message = typeof body?.message === 'string' ? body.message : `Falha ao regenerar Tarefa: ${response.status}`;
      } catch {
        message = `Falha ao regenerar Tarefa: ${response.status}`;
      }
      throw new ApiError(message, response.status);
    }
    const { data } = await response.json();
    return data;
  },

  /**
   * Gera o Pull Request final de uma Demanda (POST /demands/:id/gerar-pr) (US10 — CA1–CA6).
   * Envia o token de localStorage no cabeçalho Authorization: Bearer via request().
   * Retorna { githubPrNumber, githubPrUrl } em caso de sucesso.
   * Lança ApiError quando a resposta não é ok:
   *   - 403: demanda não pertence ao desenvolvedor (CA6)
   *   - 400: tarefas sem resultado aprovado (CA2) ou falha do repositório (CA5)
   *   - 404: demanda não encontrada
   */
  async generatePullRequestFinal(demandId: string): Promise<{
    githubPrNumber: number;
    githubPrUrl: string;
  }> {
    let response: Response;
    try {
      response = await this.request(`/demands/${demandId}/gerar-pr`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
    } catch {
      throw new ApiError(
        'Erro de conexão com o servidor. Verifique sua internet e tente novamente.',
        null
      );
    }
    if (!response.ok) {
      let message: string;
      try {
        const body = await response.json();
        message = typeof body?.message === 'string' ? body.message : `Falha ao gerar Pull Request final: ${response.status}`;
      } catch {
        message = `Falha ao gerar Pull Request final: ${response.status}`;
      }
      throw new ApiError(message, response.status);
    }
    const { data } = await response.json();
    return data as { githubPrNumber: number; githubPrUrl: string };
  },

  /**
   * Rejeita um Plano de Tarefas (PATCH /plans/:id/reject).
   * Envia o token de localStorage no cabeçalho Authorization: Bearer via request().
   * O motivo da rejeição é obrigatório (RN02) e é enviado no corpo da requisição.
   * Lança ApiError quando a resposta não é ok ou erro de rede.
   */
  async rejectPlan(planId: string, rejectionReason: string): Promise<unknown> {
    let response: Response;
    try {
      response = await this.request(`/plans/${planId}/reject`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rejectionReason }),
      });
    } catch {
      throw new ApiError(
        'Erro de conexão com o servidor. Verifique sua internet e tente novamente.',
        null,
      );
    }
    if (!response.ok) {
      let message: string;
      try {
        const body = await response.json();
        message =
          typeof body?.message === 'string'
            ? body.message
            : `Falha ao rejeitar Plano: ${response.status}`;
      } catch {
        message = `Falha ao rejeitar Plano: ${response.status}`;
      }
      throw new ApiError(message, response.status);
    }
    return response.json();
  },
};
