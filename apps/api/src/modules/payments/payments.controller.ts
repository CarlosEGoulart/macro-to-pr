import {
  Controller,
  Get,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { PagamentoConfiguracaoResponseDto } from './dto/pagamento-configuracao.response.dto.js';

@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('pagamentos')
export class PaymentsController {
  constructor(private readonly configService: ConfigService) {}

  @Get('configuracao')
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
}
