import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty } from 'class-validator';

/**
 * DTO para rejeitar o Resultado de execução de uma Tarefa
 * (PATCH /tarefas/:id/resultados/rejeitar).
 *
 * O motivo é obrigatório (RN05): sem ele a rejeição não é registrada.
 */
export class RejeitarResultadoDto {
  @ApiProperty({
    description: 'Motivo da rejeição do Resultado de execução.',
  })
  @IsString()
  @IsNotEmpty()
  motivo: string;
}
