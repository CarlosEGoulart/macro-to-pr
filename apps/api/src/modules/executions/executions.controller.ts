import {
  Controller,
  Post,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../modules/auth/jwt-auth.guard.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { ExecutionsService } from './executions.service.js';
import { ExecutionAttemptResponseDto } from './dto/execution-attempt.response.dto.js';

@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('tarefas')
export class ExecutionsController {
  constructor(private readonly executionsService: ExecutionsService) {}

  @Post(':id/executar')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Inicia a execução de uma Tarefa' })
  @ApiResponse({
    status: 201,
    description: 'Tentativa de execução iniciada com sucesso.',
    type: ExecutionAttemptResponseDto,
  })
  async executar(
    @Param('id') id: string,
    @CurrentUser() developerId: string,
  ): Promise<ExecutionAttemptResponseDto> {
    return this.executionsService.executarTarefa(id, developerId);
  }
}
