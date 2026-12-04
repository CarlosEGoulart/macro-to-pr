import { ApiProperty } from '@nestjs/swagger';
import { ExecutionAttemptStatus } from '../../../generated/prisma/enums.js';

/**
 * Resposta da criação de uma Tentativa de execução (POST /tarefas/:id/executar).
 */
export class ExecutionAttemptResponseDto {
  @ApiProperty({ description: 'Identificador único da Tentativa de execução.' })
  id: string;

  @ApiProperty({ description: 'Identificador da Tarefa executada.' })
  taskId: string;

  @ApiProperty({ enum: ExecutionAttemptStatus, description: 'Status da tentativa.' })
  status: ExecutionAttemptStatus;

  @ApiProperty({ description: 'Data/hora de início da execução.' })
  startedAt: Date;

  @ApiProperty({
    description: 'Quantidade de créditos consumidos (sempre 1).',
  })
  creditConsumed: number;
}
