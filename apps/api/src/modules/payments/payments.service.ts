import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PaymentsRepository } from './payments.repository.js';
import { GatewayService } from './gateway.service.js';
import { PaymentStatus } from '../../generated/prisma/client.js';

@Injectable()
export class PaymentsService {
  constructor(
    private readonly paymentsRepository: PaymentsRepository,
    private readonly gatewayService: GatewayService,
  ) {}

  /**
   * Cria o Payment do Pedido e solicita a cobrança ao gateway.
   *
   * Regras de negócio desta tarefa:
   * - Apenas o dono do Pedido pode cobrá-lo (isolamento via developerId).
   * - `transaction_amount` vem do banco (priceCents do CreditOrder), nunca do corpo.
   * - A cobrança leva a chave de idempotência (id do Payment) e o
   *   `external_reference` com o id do Pedido.
   * - O Payment é criado com status `AwaitingConfirmation`; o
   *   `gatewayPaymentId` é preenchido pela resposta do gateway.
   */
  async cobrar(
    developerId: string,
    creditOrderId: string,
    dados: {
      token: string;
      payment_method_id: string;
      identificação: string;
    },
  ) {
    // 1. Isolamento: só o dono do Pedido pode cobrá-lo.
    const creditOrder =
      await this.paymentsRepository.findCreditOrderByIdAndDeveloper(
        creditOrderId,
        developerId,
      );
    if (!creditOrder) {
      throw new NotFoundException(
        'Pedido de créditos não encontrado ou você não tem permissão para pagá-lo.',
      );
    }

    // 2. Cria o Payment em AwaitingConfirmation com o valor do banco.
    const payment = await this.paymentsRepository.createPayment({
      creditOrderId: creditOrder.id,
      amountCents: creditOrder.priceCents,
    });

    // 3. E-mail do pagador (dono do pedido) para a cobrança.
    const payerEmail =
      await this.paymentsRepository.findDeveloperEmail(developerId);

    // 4. Chama o gateway com o valor do banco (nunca do navegador),
    //    chave de idempotência = id do Payment e external_reference = id do Pedido.
    const gatewayResultado = await this.gatewayService.cobrar(
      {
        transaction_amount: creditOrder.priceCents,
        token: dados.token,
        payment_method_id: dados.payment_method_id,
        installments: 1,
        payer: {
          email: payerEmail ?? '',
          identification: {
            type: 'CPF',
            number: dados.identificação,
          },
        },
        external_reference: creditOrder.id,
      },
      payment.id,
    );

    // 5. Grava o gatewayPaymentId e o status retornados pelo gateway.
    return this.paymentsRepository.updatePaymentGateway(
      payment.id,
      gatewayResultado.id,
      gatewayResultado.status as PaymentStatus,
    );
  }
}
