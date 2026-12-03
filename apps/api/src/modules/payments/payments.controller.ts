import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { PagamentoConfiguracaoResponseDto } from './dto/pagamento-configuracao.response.dto.js';
import { CobrarPagamentoDto } from './dto/cobrar-pagamento.dto.js';
import { PagamentoCriadoResponseDto } from './dto/pagamento-criado.response.dto.js';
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
      publicKey: this.configService.get<string>('PAGAMENTO_PUBLIC_KEY') ?? '',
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
}
