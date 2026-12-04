import 'reflect-metadata';
import { ApiProperty } from '@nestjs/swagger';

/**
 * DTO de resposta da consulta de saldo (US13 — CA1).
 * Conforme a arquitectura: campo `saldo` (number) com o saldo atual do desenvolvedor.
 */
export class SaldoResponseDto {
  @ApiProperty({
    description: 'Saldo atual de créditos disponíveis para uso do desenvolvedor.',
    example: 250,
  })
  saldo: number;
}
