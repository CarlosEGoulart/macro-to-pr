import {
  Controller,
  Post,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
  Body,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../modules/auth/jwt-auth.guard.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { ExecutionsService } from './executions.service.js';
import { ExecutionAttemptResponseDto } from './dto/execution-attempt.response.dto.js';
import { FinalizarFalhaDto } from './dto/finalizar-falha.dto.js';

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

  @Post(':id/finalizar-falha')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Finaliza uma tentativa de execução como falha com reembolso' })
  @ApiResponse({
    status: 200,
    description: 'Tentativa finalizada como falha e crédito reembolsado.',
    type: ExecutionAttemptResponseDto,
  })
  async finalizarFalha(
    @Param('id') id: string,
    @Body() dto: FinalizarFalhaDto,
    @CurrentUser() developerId: string,
  ): Promise<ExecutionAttemptResponseDto> {
    const attempt = await this.executionsService.finalizarComoFalha(
      id,
      dto.failureReason,
      developerId,
    );
    return {
      id: attempt.id,
      taskId: attempt.taskId,
      status: attempt.status,
      startedAt: attempt.startedAt,
      creditConsumed: attempt.creditConsumed,
    };
  }
}
