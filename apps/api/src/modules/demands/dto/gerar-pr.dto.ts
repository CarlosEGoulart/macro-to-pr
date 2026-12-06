import 'reflect-metadata';
import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsString } from 'class-validator';

/**
 * DTO de entrada para geração do Pull Request final de uma Demanda.
 * O identificador da demanda vem do parâmetro de rota `:id`, não do corpo.
 */
export class GerarPrDto {}

/**
 * DTO de resposta da geração do Pull Request final de uma Demanda.
 * Contém a referência do PR criado no Repositório associado.
 */
export class GerarPrResponseDto {
  @ApiProperty({
    description: 'Número do Pull Request no Repositório GitHub.',
    example: 42,
  })
  @IsInt()
  githubPrNumber: number;

  @ApiProperty({
    description: 'URL do Pull Request no Repositório GitHub.',
    example: 'https://github.com/owner/repo/pull/42',
  })
  @IsString()
  githubPrUrl: string;
}
