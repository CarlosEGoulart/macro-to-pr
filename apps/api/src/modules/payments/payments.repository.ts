import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  PaymentStatus,
  CreditOrderStatus,
  MovementType,
  MovementSource,
} from '../../generated/prisma/client.js';
import { PrismaClient } from '../../generated/prisma/client.js';

type TxClient = Omit<
  PrismaClient,
  '$connect' | '$disconnect' | '$on' | '$use' | '$extends'
>;

@Injectable()
export class PaymentsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Busca um Pedido de crédito verificando que pertence ao desenvolvedor.
   * Retorna null quando o pedido não existe ou não é do desenvolvedor (isolamento).
   */
  async findCreditOrderByIdAndDeveloper(
    creditOrderId: string,
    developerId: string,
  ) {
    return this.prisma.creditOrder.findUnique({
      where: { id: creditOrderId, developerId },
      include: { package: true },
    });
  }

  /**
   * Cria o Payment em status `AwaitingConfirmation` com o valor do banco
   * (`amountCents` = priceCents do Pedido).
   *
   * `gatewayPaymentId` é gravado com um valor temporário (`pending-<creditOrderId>`)
   * e atualizado pelo serviço após a resposta do gateway.
   */
  async createPayment(data: {
    creditOrderId: string;
    amountCents: number;
  }) {
    return this.prisma.payment.create({
      data: {
        creditOrderId: data.creditOrderId,
        gateway: 'MercadoPago',
        gatewayPaymentId: `pending-${data.creditOrderId}`,
        amountCents: data.amountCents,
        status: PaymentStatus.AwaitingConfirmation,
        payload: {},
        signatureVerified: false,
      },
    });
  }

  /**
   * Atualiza o Payment com o `gatewayPaymentId` real retornado pelo gateway
   * e o status da cobrança.
   */
  async updatePaymentGateway(
    paymentId: string,
    gatewayPaymentId: string,
    status: PaymentStatus,
  ) {
    return this.prisma.payment.update({
      where: { id: paymentId },
      data: {
        gatewayPaymentId,
        status,
      },
    });
  }

  /**
   * Busca o e-mail do desenvolvedor (usado como `payer.email` na cobrança).
   */
  async findDeveloperEmail(developerId: string) {
    const developer = await this.prisma.developer.findUnique({
      where: { id: developerId },
      select: { email: true },
    });
    return developer?.email ?? null;
  }

  /**
   * Busca um Payment pelo `gatewayPaymentId` (identificador do gateway).
   *
   * Usado para idempotência: se já existe um Payment com esse identificador,
   * a notificação já foi processada e não deve gerar efeitos colaterais.
   *
   * @param tx - cliente Prisma opcional (para uso dentro de transação).
   */
  async findPaymentByGatewayPaymentId(
    gatewayPaymentId: string,
    tx: TxClient = this.prisma,
  ) {
    return tx.payment.findUnique({
      where: { gatewayPaymentId },
      include: { creditOrder: true },
    });
  }

  /**
   * Atualiza o status do Payment (ex.: para `Confirmed`) dentro de uma
   * transação atômica.
   *
   * @param paymentId - ID do Payment.
   * @param status - Novo status do Payment.
   * @param tx - cliente Prisma opcional (para uso dentro de transação).
   */
  async updatePaymentStatus(
    paymentId: string,
    status: PaymentStatus,
    tx: TxClient = this.prisma,
  ) {
    return tx.payment.update({
      where: { id: paymentId },
      data: { status },
    });
  }

  /**
   * Atualiza o status do CreditOrder (ex.: para `Paid`) dentro de uma
   * transação atômica.
   *
   * @param creditOrderId - ID do Pedido de créditos.
   * @param status - Novo status do Pedido.
   * @param tx - cliente Prisma opcional (para uso dentro de transação).
   */
  async updateCreditOrderStatus(
    creditOrderId: string,
    status: CreditOrderStatus,
    tx: TxClient = this.prisma,
  ) {
    return tx.creditOrder.update({
      where: { id: creditOrderId },
      data: { status },
    });
  }

  /**
   * Busca o CreditBalance de um desenvolvedor dentro de uma transação.
   *
   * @param developerId - ID do desenvolvedor.
   * @param tx - cliente Prisma opcional (para uso dentro de transação).
   */
  async findCreditBalanceByDeveloper(
    developerId: string,
    tx: TxClient = this.prisma,
  ) {
    return tx.creditBalance.findUnique({
      where: { developerId },
    });
  }

  /**
   * Cria ou atualiza o CreditBalance de um desenvolvedor, somando `amountCents`
   * ao saldo atual. Retorna o saldo já atualizado.
   *
   * @param developerId - ID do desenvolvedor.
   * @param amountCents - Valor a somar ao saldo.
   * @param tx - cliente Prisma opcional (para uso dentro de transação).
   */
  async upsertCreditBalance(
    developerId: string,
    amountCents: number,
    tx: TxClient = this.prisma,
  ) {
    const existente = await tx.creditBalance.findUnique({
      where: { developerId },
    });

    if (existente) {
      return tx.creditBalance.update({
        where: { developerId },
        data: {
          amount: {
            increment: amountCents,
          },
        },
      });
    }

    return tx.creditBalance.create({
      data: {
        developerId,
        amount: amountCents,
      },
    });
  }

  /**
   * Cria um CreditMovement de entrada (tipo Credit) dentro de uma transação.
   *
   * @param developerId - ID do desenvolvedor.
   * @param amount - Valor do movimento.
   * @param balanceAfter - Saldo após o movimento.
   * @param sourceId - ID da fonte (ex.: id do CreditOrder).
   * @param tx - cliente Prisma opcional (para uso dentro de transação).
   */
  async createCreditMovement(
    developerId: string,
    amount: number,
    balanceAfter: number,
    sourceId: string,
    tx: TxClient = this.prisma,
  ) {
    return tx.creditMovement.create({
      data: {
        developerId,
        type: MovementType.Credit,
        amount,
        balanceAfter,
        source: MovementSource.CreditOrder,
        sourceId,
      },
    });
  }
}
