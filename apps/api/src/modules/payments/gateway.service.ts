import { Injectable } from '@nestjs/common';

/**
 * Resultado da cobrança junto ao gateway de pagamento (Mercado Pago).
 */
export interface GatewayCobrarResult {
  /** Identificador do pagamento no gateway (gatewayPaymentId). */
  id: string;
  /** Status do pagamento retornado pelo gateway. */
  status: string;
}

/**
 * Dados enviados na cobrança ao gateway.
 */
export interface GatewayCobrarDados {
  transaction_amount: number;
  token: string;
  payment_method_id: string;
  installments: number;
  payer: {
    email: string;
    identification: {
      type: string;
      number: string;
    };
  };
  external_reference: string;
}

/**
 * Resultado da consulta de um pagamento junto ao gateway.
 */
export interface GatewayBuscarPagamentoResult {
  /** Identificador do pagamento no gateway. */
  id: string;
  /** Status do pagamento retornado pelo gateway (ex.: approved, rejected, pending). */
  status: string;
}

/**
 * Serviço de integração com o gateway de pagamento (Mercado Pago).
 *
 * É um provider injetável e dublável: em testes de integração ele é trocado
 * por um dublê (via `overrideProvider`) para não chamar o Mercado Pago real.
 */
@Injectable()
export class GatewayService {
  /**
   * Solicita a cobrança ao gateway.
   *
   * @param dados - Dados do pagamento (valor vem do banco, nunca do navegador).
   * @param idempotencyKey - Chave de idempotência (id do Payment no banco).
   */
  async cobrar(
    dados: GatewayCobrarDados,
    idempotencyKey: string,
  ): Promise<GatewayCobrarResult> {
    // TODO #14: implementar chamada real ao Mercado Pago (POST /v1/payments)
    // com o access token de PAGAMENTO_ACCESS_TOKEN e cabeçalho X-Idempotency-Key.
    throw new Error(
      'GatewayService.cobrar não implementado: use um dublê em testes.',
    );
  }

  /**
   * Consulta o status de um pagamento já existente no gateway.
   *
   * Usado pelo webhook para confirmar o pagamento antes de atualizar o pedido.
   *
   * @param gatewayPaymentId - Identificador do pagamento no gateway.
   */
  async buscarPagamento(
    _gatewayPaymentId: string,
  ): Promise<GatewayBuscarPagamentoResult> {
    // TODO #14: implementar chamada real ao Mercado Pago (GET /v1/payments/{id})
    // com o access token de PAGAMENTO_ACCESS_TOKEN.
    throw new Error(
      'GatewayService.buscarPagamento não implementado: use um dublê em testes.',
    );
  }
}
