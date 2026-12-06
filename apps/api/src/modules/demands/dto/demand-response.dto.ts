import 'reflect-metadata';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDate,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import {
  DemandStatus,
  PriorityDemand,
  TypeDemand,
} from '../../../generated/prisma/client.js';

export class DemandRepositoryResponseDto {
  @ApiProperty()
  @IsUUID()
  id: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  fullName: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  url: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  owner: string;
}

export class DemandProjectResponseDto {
  @ApiProperty()
  @IsUUID()
  id: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ type: DemandRepositoryResponseDto })
  @ValidateNested()
  @Type(() => DemandRepositoryResponseDto)
  repository: DemandRepositoryResponseDto;
}

/**
 * DTO de resposta da consulta de uma Demanda (`GET /demandas/:id`).
 * Espelha a entidade `Demand` persistida, incluindo a referência do Pull
 * Request (`githubPrNumber` / `githubPrUrl`) que fica acessível após a
 * criação bem-sucedida do PR final (US10 — CA3).
 */
export class DemandResponseDto {
  @ApiProperty()
  @IsUUID()
  id: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiProperty()
  @IsString()
  description: string;

  @ApiProperty({ enum: TypeDemand })
  @IsEnum(TypeDemand)
  type: TypeDemand;

  @ApiProperty({ enum: PriorityDemand })
  @IsEnum(PriorityDemand)
  priority: PriorityDemand;

  @ApiProperty()
  @IsUUID()
  projectId: string;

  @ApiProperty({ enum: DemandStatus })
  @IsEnum(DemandStatus)
  status: DemandStatus;

  /**
   * Número do Pull Request final no Repositório associado.
   * Ausente (`null`) até que o PR seja criado com sucesso.
   */
  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  githubPrNumber?: number | null;

  /**
   * URL do Pull Request final no Repositório associado.
   * Ausente (`null`) até que o PR seja criado com sucesso.
   */
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  githubPrUrl?: string | null;

  /**
   * Motivo da falha ao criar o Pull Request, quando aplicável (US10 — CA5).
   * Preenchido quando a criação falha por indisponibilidade/falta de acesso
   * ao Repositório; limpo (`null`) quando o PR é criado com sucesso ou ainda
   * não houve tentativa.
   */
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  prFailureReason?: string | null;

  @ApiProperty()
  @IsDate()
  createdAt: Date;

  @ApiProperty()
  @IsDate()
  updatedAt: Date;

  @ApiProperty({ type: DemandProjectResponseDto })
  @ValidateNested()
  @Type(() => DemandProjectResponseDto)
  project: DemandProjectResponseDto;
}
