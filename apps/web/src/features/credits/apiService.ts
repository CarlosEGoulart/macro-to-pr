export const API_BASE_URL = 'http://localhost:3000';

/**
 * Pacote de créditos retornado pelo backend (listagem de pacotes ativos).
 */
export interface CreditPackage {
  id: string;
  name: string;
  creditsAmount: number;
  priceCents: number;
  active: boolean;
}

/**
 * Pedido de créditos retornado pelo backend ao criar um pedido (envolto em { data } pelo interceptor).
 */
export interface CreditOrder {
  id: string;
  developerId: string;
  packageId: string;
  creditsAmount: number;
  priceCents: number;
  status: 'AwaitingPayment' | 'Paid' | 'NotPaid';
  createdAt: string;
  paidAt: string | null;
}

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

/**
 * Único ponto de entrada para as chamadas da API de créditos (CA5).
 * Lê o token de `localStorage` a cada chamada e o envia no cabeçalho
 * `Authorization: Bearer <token>`. Quando não há token, nenhum cabeçalho
 * de autenticação é adicionado.
 * Caminhos relativos (ex.: '/credit-packages') são prefixados com API_BASE_URL
 * para apontar ao backend real. URLs absolutas são enviadas como estão.
 */
async function creditRequest(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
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
    localStorage.removeItem('token');
    window.location.href = '/login';
  }
  return response;
}

/**
 * Lista os Pacotes de créditos ativos disponíveis para compra (GET /credit-packages).
 * Envia o token de localStorage no cabeçalho Authorization: Bearer via creditRequest().
 * Lança ApiError quando a resposta não é ok (400, 401, etc.) ou erro de rede.
 */
export async function listCreditPackages(): Promise<CreditPackage[]> {
  let response: Response;
  try {
    response = await creditRequest('/credit-packages', {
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
          : `Falha ao listar pacotes de créditos: ${response.status}`;
    } catch {
      message = `Falha ao listar pacotes de créditos: ${response.status}`;
    }
    throw new ApiError(message, response.status);
  }
  const { data } = await response.json();
  return data as CreditPackage[];
}

/**
 * Cria um Pedido de créditos (POST /credit-orders).
 * Envia o token de localStorage no cabeçalho Authorization: Bearer via creditRequest().
 * O corpo enviado é { packageId }.
 * Lança ApiError quando a resposta não é ok (400, 401, 403, etc.) ou erro de rede.
 */
export async function createCreditOrder(packageId: string): Promise<CreditOrder> {
  let response: Response;
  try {
    response = await creditRequest('/credit-orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ packageId }),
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
          : `Falha ao criar Pedido de créditos: ${response.status}`;
    } catch {
      message = `Falha ao criar Pedido de créditos: ${response.status}`;
    }
    throw new ApiError(message, response.status);
  }
  const { data } = await response.json();
  return data as CreditOrder;
}
