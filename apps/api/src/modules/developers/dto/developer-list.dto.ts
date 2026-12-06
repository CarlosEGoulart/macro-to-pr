import 'reflect-metadata';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

/**
 * Query params de listagem de Desenvolvedores (GET /developers).
 * - page: página (default 1)
 * - limit: itens por página (default 10, max 100)
 * - q: busca opcional por email ou nome
 */
export class DeveloperListDto {
  @ApiPropertyOptional({ description: 'Número da página', default: 1, example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({
    description: 'Itens por página',
    default: 10,
    example: 10,
    maximum: 100,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    description: 'Busca por email ou nome',
    example: 'dev@email.com',
  })
  @IsOptional()
  @IsString()
  q?: string;
}
