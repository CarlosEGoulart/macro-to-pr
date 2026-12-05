import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsInt, Min } from 'class-validator';

/**
 * DTO para finalizar uma tentativa de execução com sucesso,
 * anexando o Resultado de execução (POST /tarefas/:id/finalizar-sucesso).
 */
export class FinalizarSucessoDto {
  @ApiProperty({
    description: 'Diff do resultado da execução (JSON serializado como string).',
  })
  @IsString()
  @IsNotEmpty()
  diff: string;

  @ApiProperty({
    description: 'Quantidade de arquivos alterados na execução.',
  })
  @IsInt()
  @Min(0)
  filesChanged: number;

  @ApiProperty({
    description: 'Resumo do resultado da execução.',
  })
  @IsString()
  @IsNotEmpty()
  summary: string;
}
