import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { PaymentStatus } from '../../generated/prisma/client.js';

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
}
