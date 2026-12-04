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
import { MovimentacoesService } from './movimentacoes.service.js';
import { MovimentacaoResponseDto } from './dto/movimentacoes.response.dto.js';

/**
 * Controller da rota GET /credits/movimentacoes (US13 — CA2/CA3/CA4/CA5).
 *
 * - Protegida por JWT (JwtAuthGuard).
 * - O desenvolvedor autenticado consulta apenas seu próprio histórico,
 *   obtido via CurrentUser (developerId do token).
 */
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('credits')
export class MovimentacoesController {
  constructor(private readonly movimentacoesService: MovimentacoesService) {}

  @Get('movimentacoes')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Lista o histórico de movimentações de créditos do desenvolvedor autenticado',
  })
  @ApiResponse({
    status: 200,
    description: 'Lista de movimentações de créditos.',
    type: [MovimentacaoResponseDto],
  })
  async listarMovimentacoes(
    @CurrentUser() developerId: string,
  ): Promise<MovimentacaoResponseDto[]> {
    return this.movimentacoesService.listarMovimentacoes(developerId);
  }
}
