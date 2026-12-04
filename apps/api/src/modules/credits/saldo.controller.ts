import {
  Controller,
  Get,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../modules/auth/jwt-auth.guard.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { SaldoService } from './saldo.service.js';
import { SaldoResponseDto } from './dto/saldo.response.dto.js';

/**
 * Controller da rota GET /credits/saldo (US13 — CA1).
 *
 * - Protegida por JWT (JwtAuthGuard).
 * - O desenvolvedor autenticado consulta apenas seu próprio saldo,
 *   obtido via CurrentUser (developerId do token).
 */
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('credits')
export class SaldoController {
  constructor(private readonly saldoService: SaldoService) {}

  @Get('saldo')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Consulta o saldo atual de créditos do desenvolvedor autenticado',
  })
  @ApiResponse({
    status: 200,
    description: 'Saldo atual de créditos.',
    type: SaldoResponseDto,
  })
  async getSaldo(
    @CurrentUser() developerId: string,
  ): Promise<SaldoResponseDto> {
    return this.saldoService.getSaldo(developerId);
  }
}
