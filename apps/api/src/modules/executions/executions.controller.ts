import {
  Controller,
  Post,
  Patch,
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
import { FinalizarSucessoDto } from './dto/finalizar-sucesso.dto.js';
import { RegenerarTarefaDto } from './dto/regenerar-tarefa.dto.js';
import { RejeitarResultadoDto } from './dto/rejeitar-resultado.dto.js';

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
    return attempt;
  }

  @Post(':id/finalizar-sucesso')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Finaliza uma tentativa de execução com sucesso e anexa o Resultado de execução',
  })
  @ApiResponse({
    status: 200,
    description: 'Tentativa finalizada com sucesso e resultado vinculado.',
    type: ExecutionAttemptResponseDto,
  })
  async finalizarSucesso(
    @Param('id') id: string,
    @Body() dto: FinalizarSucessoDto,
    @CurrentUser() developerId: string,
  ): Promise<ExecutionAttemptResponseDto> {
    const attempt = await this.executionsService.finalizarComoSucesso(
      id,
      dto,
      developerId,
    );
    return attempt;
  }

  @Post(':id/regenerar')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Inicia a regeneração de uma Tarefa após rejeição' })
  @ApiResponse({
    status: 201,
    description: 'Nova Tentativa de execução iniciada com sucesso.',
    type: ExecutionAttemptResponseDto,
  })
  async regenerar(
    @Param('id') id: string,
    @Body() dto: RegenerarTarefaDto,
    @CurrentUser() developerId: string,
  ): Promise<ExecutionAttemptResponseDto> {
    return this.executionsService.regenerarComoSucesso(id, developerId);
  }

  @Patch(':id/resultados/aprovar')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Aprova o Resultado de execução de uma Tarefa' })
  @ApiResponse({
    status: 200,
    description: 'Resultado aprovado e Tarefa marcada como concluída (Approved).',
  })
  async aprovarResultado(
    @Param('id') id: string,
    @CurrentUser() developerId: string,
  ) {
    return this.executionsService.aprovarResultado(id, developerId);
  }

  @Patch(':id/resultados/rejeitar')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Rejeita o Resultado de execução de uma Tarefa' })
  @ApiResponse({
    status: 200,
    description: 'Resultado rejeitado e Tarefa marcada como Rejected.',
  })
  async rejeitarResultado(
    @Param('id') id: string,
    @Body() dto: RejeitarResultadoDto,
    @CurrentUser() developerId: string,
  ) {
    return this.executionsService.rejeitarResultado(
      id,
      developerId,
      dto.motivo,
    );
  }
}
