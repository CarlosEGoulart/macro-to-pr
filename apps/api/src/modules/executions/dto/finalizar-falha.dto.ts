import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty } from 'class-validator';

/**
 * DTO para finalizar uma tentativa de execução como falha
 * (POST /tarefas/:id/finalizar-falha).
 */
export class FinalizarFalhaDto {
  @ApiProperty({
    description: 'Motivo da falha da tentativa de execução.',
  })
  @IsString()
  @IsNotEmpty()
  failureReason: string;
}
