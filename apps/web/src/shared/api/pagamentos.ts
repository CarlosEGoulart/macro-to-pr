export const API_BASE_URL = 'http://localhost:3000';

/**
 * Erro da API de pagamentos com o status HTTP da resposta.
 * Permite distinguir falhas de negócio (401, etc.) de erros de rede.
 */
export class PagamentosApiError extends Error {
  readonly status: number | null;

  constructor(message: string, status: number | null = null) {
    super(message);
    this.name = 'PagamentosApiError';
    this.status = status;
  }
}

/**
 * Único ponto de entrada para as chamadas da API de pagamentos.
 * Lê o token de `localStorage` a cada chamada e o envia no cabeçalho
 * `Authorization: Bearer <token>`. Quando não há token, nenhum cabeçalho
 * de autenticação é adicionado.
 * Caminhos relativos (ex.: '/pagamentos/configuracao') são prefixados com
 * API_BASE_URL para apontar ao backend real. URLs absolutas são enviadas
 * como estão.
 */
async function pagamentosRequest(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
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
  return response;
}

/**
 * Obtém a Public Key do gateway de pagamento (GET /pagamentos/configuracao).
 * Rota protegida por JWT: exige token válido em localStorage.
 *
 * CA3: quando o backend responde 401 (sessão expirada), limpa o token e
 * redireciona para /login. Após o login, o front retoma o Pedido
 * automaticamente usando o `external_reference`.
 *
 * Lança PagamentosApiError quando a resposta não é ok (exceto 401, que
 * redireciona) ou erro de rede.
 */
export async function obterPublicKey(): Promise<string> {
  let response: Response;
  try {
    response = await pagamentosRequest('/pagamentos/configuracao', {
      method: 'GET',
    });
  } catch {
    throw new PagamentosApiError(
      'Erro de conexão com o servidor. Verifique sua internet e tente novamente.',
      null,
    );
  }

  if (response.status === 401) {
    // Sessão expirada/revogada: limpa o token e leva de volta ao login.
    localStorage.removeItem('token');
    window.location.href = '/login';
    throw new PagamentosApiError('Sessão expirada. Faça login novamente.', 401);
  }

  if (!response.ok) {
    let message: string;
    try {
      const body = await response.json();
      message =
        typeof body?.message === 'string'
          ? body.message
          : `Falha ao obter configuração de pagamento: ${response.status}`;
    } catch {
      message = `Falha ao obter configuração de pagamento: ${response.status}`;
    }
    throw new PagamentosApiError(message, response.status);
  }

  const { publicKey } = await response.json();
  return publicKey as string;
}
