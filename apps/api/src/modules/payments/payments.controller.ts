import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  Headers,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Public } from '../../common/decorators/public.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { PagamentoConfiguracaoResponseDto } from './dto/pagamento-configuracao.response.dto.js';
import { CobrarPagamentoDto } from './dto/cobrar-pagamento.dto.js';
import { PagamentoCriadoResponseDto } from './dto/pagamento-criado.response.dto.js';
import { WebhookMercadoPagoResponseDto } from './dto/webhook-mercadopago.response.dto.js';
import { PaymentsService } from './payments.service.js';

@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class PaymentsController {
  constructor(
    private readonly configService: ConfigService,
    private readonly paymentsService: PaymentsService,
  ) {}

  @Get('/pagamentos/configuracao')
  @ApiOperation({
    summary: 'Devolve a Public Key do gateway de pagamento para o frontend',
  })
  @ApiResponse({
    status: 200,
    description: 'Public Key do gateway de pagamento.',
    type: PagamentoConfiguracaoResponseDto,
  })
  async configuracao(): Promise<PagamentoConfiguracaoResponseDto> {
    return {
      publicKey: this.configService.get<string>('MERCADO_PAGO_PUBLIC_KEY') ?? '',
    };
  }

  @Post('/credit-orders/:id/pagamento')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary:
      'Cria o Payment de um Pedido de créditos e solicita a cobrança ao gateway',
  })
  @ApiResponse({
    status: 201,
    description: 'Payment criado e cobrança solicitada ao gateway.',
    type: PagamentoCriadoResponseDto,
  })
  async cobrar(
    @Param('id') creditOrderId: string,
    @CurrentUser() developerId: string,
    @Body() cobrarPagamentoDto: CobrarPagamentoDto,
  ): Promise<PagamentoCriadoResponseDto> {
    const payment = await this.paymentsService.cobrar(
      developerId,
      creditOrderId,
      cobrarPagamentoDto,
    );

    return {
      id: payment.id,
      creditOrderId: payment.creditOrderId,
      gatewayPaymentId: payment.gatewayPaymentId,
      amountCents: payment.amountCents,
      status: payment.status,
      createdAt: payment.createdAt,
    };
  }

  /**
   * Webhook do Mercado Pago — público (sem JWT).
   *
   * Verifica a assinatura HMAC-SHA256 antes de qualquer processamento,
   * consulta o pagamento no gateway e atualiza o Pedido em transação atômica.
   * Assinatura inválida → 401, nada muda. Idempotência por `gatewayPaymentId`.
   */
  @Post('/webhooks/mercadopago')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Recebe notificação de pagamento do Mercado Pago (webhook público).',
  })
  @ApiResponse({
    status: 200,
    description: 'Notificação recebida e processada.',
    type: WebhookMercadoPagoResponseDto,
  })
  async webhookMercadoPago(
    @Query('data.id') dataId: string,
    @Headers('x-signature') xSignature: string,
    @Headers('x-request-id') xRequestId: string | undefined,
  ): Promise<WebhookMercadoPagoResponseDto> {
    await this.paymentsService.processarWebhook(
      dataId,
      xRequestId,
      xSignature,
    );

    return { received: true };
  }
}
