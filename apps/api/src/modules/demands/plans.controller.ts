import {
  Controller,
  Patch,
  Param,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../modules/auth/jwt-auth.guard.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { DemandsService } from './demands.service.js';
import { ApprovePlanResponseDto } from './dto/task-plan.dto.js';

@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('plans')
export class PlansController {
  constructor(private readonly demandsService: DemandsService) {}

  @Patch(':id/approve')
  @ApiOperation({ summary: 'Aprova um Plano de Tarefas' })
  @ApiResponse({
    status: 200,
    description: 'Plano aprovado com sucesso.',
    type: ApprovePlanResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Não autenticado.' })
  @ApiResponse({ status: 403, description: 'Não autorizado (plano de outro desenvolvedor).' })
  @ApiResponse({ status: 404, description: 'Plano de tarefas não encontrado.' })
  async approvePlan(
    @Param('id') id: string,
    @CurrentUser() userId: string,
  ): Promise<ApprovePlanResponseDto> {
    const developerId = userId;
    return this.demandsService.approvePlan(id, developerId);
  }
}
