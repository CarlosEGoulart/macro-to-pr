import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PaymentsRepository } from './payments.repository.js';
import { GatewayService } from './gateway.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { PaymentStatus } from '../../generated/prisma/client.js';

/**
 * Tolerância (em segundos) para aceitar notificações com `ts` antigo.
 * Notificações com timestamp mais antigo que este valor são rejeitadas.
 */
const TOLERANCE_SECONDS = 5 * 60; // 5 minutos

@Injectable()
export class PaymentsService {
  constructor(
    private readonly paymentsRepository: PaymentsRepository,
    private readonly gatewayService: GatewayService,
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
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

    // 2. Cria o Payment em AwaitingConfirmation com o valor do banco
    // (quantidade de créditos, não o preço em centavos).
    const payment = await this.paymentsRepository.createPayment({
      creditOrderId: creditOrder.id,
      amountCents: creditOrder.creditsAmount,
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

  /**
   * Processa uma notificação de webhook do Mercado Pago.
   *
   * Fluxo:
   * 1. Verifica a assinatura HMAC-SHA256 antes de qualquer outra coisa
   *    (assinatura inválida → 401, nada muda).
   * 2. Consulta o pagamento no gateway (`GatewayService.buscarPagamento`).
   * 3. Processa em transação atômica Prisma (Payment + CreditOrder):
   *    - Idempotência por `gatewayPaymentId` (se já processado, não duplica).
   *    - Pagamento aprovado → Payment `Confirmed` + CreditOrder `Paid`.
   *
   * Responde `200` rápido após o processamento.
   *
   * @param dataId - `data.id` da query string (identificador do pagamento no gateway).
   * @param xRequestId - cabeçalho `x-request-id`.
   * @param xSignature - cabeçalho `x-signature` no formato `ts=...,v1=...`.
   */
  async processarWebhook(
    dataId: string,
    xRequestId: string | undefined,
    xSignature: string,
  ) {
    // 1. Verificação de assinatura ANTES de tudo.
    this.verificarAssinatura(dataId, xRequestId, xSignature);

    // 2. Consulta o pagamento no gateway para confirmar o status.
    const pagamentoGateway = await this.gatewayService.buscarPagamento(dataId);

    // 3. Processamento em transação atômica Prisma (Payment + CreditOrder).
    return await this.processarEmTransacao(pagamentoGateway, dataId);
  }

  /**
   * Verifica a assinatura HMAC-SHA256 da notificação do webhook.
   *
   * Manifesto exato: `id:[data.id];request-id:[x-request-id];ts:[ts];`
   * (com `;` no final). Comparação com `crypto.timingSafeEqual` (não `===`).
   *
   * Lança `UnauthorizedException` (401) quando a assinatura não confere.
   */
  private verificarAssinatura(
    dataId: string,
    xRequestId: string | undefined,
    xSignature: string,
  ): void {
    const crypto = require('crypto');

    // Extrai `ts` e `v1` do cabeçalho `x-signature` (formato `ts=...,v1=...`).
    const partes = xSignature.split(',');
    let ts: string | undefined;
    let v1: string | undefined;
    for (const parte of partes) {
      const [chave, valor] = parte.split('=');
      if (chave === 'ts') {
        ts = valor;
      } else if (chave === 'v1') {
        v1 = valor;
      }
    }

    if (!ts || !v1) {
      throw new UnauthorizedException('Assinatura do webhook inválida.');
    }

    // Opcional: rejeita notificações com timestamp muito antigo.
    const tsEmSegundos = Math.floor(Number(ts) / 1000);
    const agoraEmSegundos = Math.floor(Date.now() / 1000);
    if (agoraEmSegundos - tsEmSegundos > TOLERANCE_SECONDS) {
      throw new UnauthorizedException('Notificação do webhook expirada.');
    }

    // Manifesto exato: `id:[data.id];request-id:[x-request-id];ts:[ts];`
    const manifesto = `id:${dataId};request-id:${xRequestId ?? ''};ts:${ts};`;

    const secret = this.configService.get<string>('MERCADO_PAGO_WEBHOOK_SECRET');
    if (!secret) {
      throw new UnauthorizedException(
        'Segredo do webhook não configurado no servidor.',
      );
    }

    const hmac = crypto
      .createHmac('sha256', secret)
      .update(manifesto)
      .digest('hex');

    // Comparação em tempo constante com `crypto.timingSafeEqual` (não `===`).
    const assinaturaEsperada = Buffer.from(hmac, 'utf8');
    const assinaturaRecebida = Buffer.from(v1, 'utf8');

    if (
      assinaturaEsperada.length !== assinaturaRecebida.length ||
      !crypto.timingSafeEqual(assinaturaEsperada, assinaturaRecebida)
    ) {
      throw new UnauthorizedException('Assinatura do webhook inválida.');
    }
  }

  /**
   * Executa o processamento atômico (Payment + CreditOrder) em transação Prisma.
   *
   * Idempotência: se já existe um Payment com o `gatewayPaymentId` do gateway
   * e seu status já é terminal (`Confirmed` ou `NotApproved`), a notificação é
   * um duplicado e não gera efeitos colaterais (CA6).
   *
   * Máquina de estados (transições permitidas):
   * - `AwaitingConfirmation` → `Confirmed` (quando o gateway diz `approved`)
   * - `AwaitingConfirmation` → `NotApproved` (quando o gateway diz `rejected`)
   * - `pending` / `in_mediation` / `authorized`: não muda o status do
   *   CreditOrder (permanece `AwaitingPayment`), sem crédito nem movimento.
   *
   * O status do Pedido é decidido pelo que o gateway disse ao servidor, nunca
   * pelo navegador.
   *
   * @param pagamentoGateway - resultado da consulta ao gateway.
   * @param gatewayPaymentId - identificador do pagamento no gateway.
   */
  private async processarEmTransacao(
    pagamentoGateway: { id: string; status: string },
    gatewayPaymentId: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      // Idempotência: verifica se já existe um Payment para este gatewayPaymentId.
      const paymentExistente = await tx.payment.findUnique({
        where: { gatewayPaymentId },
        include: { creditOrder: true },
      });

      if (!paymentExistente) {
        return {
          idempotente: false,
          processado: false,
          motivo: `Payment não encontrado para o gatewayPaymentId ${gatewayPaymentId}.`,
        };
      }

      // Idempotência: se já está em estado terminal, não duplica efeitos
      // colaterais (CA6).
      if (paymentExistente.status === PaymentStatus.Confirmed) {
        return {
          idempotente: true,
          paymentId: paymentExistente.id,
          creditOrderId: paymentExistente.creditOrderId,
          paymentStatus: paymentExistente.status,
          creditOrderStatus: paymentExistente.creditOrder.status,
        };
      }
      if (paymentExistente.status === PaymentStatus.NotApproved) {
        return {
          idempotente: true,
          paymentId: paymentExistente.id,
          creditOrderId: paymentExistente.creditOrderId,
          paymentStatus: paymentExistente.status,
          creditOrderStatus: paymentExistente.creditOrder.status,
        };
      }

      const gatewayStatus = pagamentoGateway.status;

      // Pagamento recusado pelo gateway: Payment → NotApproved e
      // CreditOrder → NotPaid, sem crédito ao saldo e sem movimento de
      // entrada (CA5).
      if (gatewayStatus === 'rejected') {
        const paymentAtualizado = await tx.payment.update({
          where: { id: paymentExistente.id },
          data: { status: PaymentStatus.NotApproved },
        });

        const creditOrderAtualizado = await tx.creditOrder.update({
          where: { id: paymentExistente.creditOrderId },
          data: { status: 'NotPaid' as const },
        });

        return {
          idempotente: false,
          processado: true,
          paymentId: paymentAtualizado.id,
          creditOrderId: creditOrderAtualizado.id,
          paymentStatus: paymentAtualizado.status,
          creditOrderStatus: creditOrderAtualizado.status,
          motivo: 'Pagamento recusado pelo gateway.',
        };
      }

      // Pagamento em análise (pending / in_mediation / authorized): não muda
      // o status do CreditOrder (permanece AwaitingPayment), sem crédito nem
      // movimento. O pedido só passa a ser pago quando o gateway confirma ao
      // servidor, nunca pelo navegador.
      if (
        gatewayStatus === 'pending' ||
        gatewayStatus === 'in_mediation' ||
        gatewayStatus === 'authorized'
      ) {
        return {
          idempotente: false,
          processado: false,
          motivo: `Pagamento em análise pelo gateway (status: ${gatewayStatus}).`,
        };
      }

      // Só processa pagamentos aprovados pelo gateway.
      if (gatewayStatus !== 'approved') {
        return {
          idempotente: false,
          processado: false,
          motivo: `Pagamento não aprovado pelo gateway (status: ${gatewayStatus}).`,
        };
      }

      // Transição permitida: AwaitingConfirmation → Confirmed.
      const paymentAtualizado = await tx.payment.update({
        where: { id: paymentExistente.id },
        data: {
          status: PaymentStatus.Confirmed,
          confirmedAt: new Date(),
        },
      });

      // Atualiza o CreditOrder para Paid (CA1).
      const creditOrderAtualizado = await tx.creditOrder.update({
        where: { id: paymentExistente.creditOrderId },
        data: { status: 'Paid' as const },
      });

      // CA1 + CA7: adiciona créditos ao Saldo do desenvolvedor e registra o
      // movimento de entrada, tudo dentro da mesma transação atômica.
      const creditBalance = await this.paymentsRepository.upsertCreditBalance(
        creditOrderAtualizado.developerId,
        creditOrderAtualizado.creditsAmount,
        tx,
      );

      await this.paymentsRepository.createCreditMovement(
        creditOrderAtualizado.developerId,
        creditOrderAtualizado.creditsAmount,
        creditBalance.amount,
        creditOrderAtualizado.id,
        tx,
      );

      return {
        idempotente: false,
        processado: true,
        paymentId: paymentAtualizado.id,
        creditOrderId: creditOrderAtualizado.id,
        paymentStatus: paymentAtualizado.status,
        creditOrderStatus: creditOrderAtualizado.status,
        creditBalanceAmount: creditBalance.amount,
      };
    });
  }
}
