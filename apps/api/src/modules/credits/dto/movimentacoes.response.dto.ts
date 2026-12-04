import 'reflect-metadata';
import { ApiProperty } from '@nestjs/swagger';

/**
 * DTO de resposta do histórico de movimentações de créditos (US13 — CA2/CA3/CA4/CA5).
 *
 * Campos: id, tipo, quantidade, saldoApós, origem, idDaOrigem, data.
 */
export class MovimentacaoResponseDto {
  @ApiProperty({
    description: 'ID da movimentação de créditos.',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  id: string;

  @ApiProperty({
    description:
      'Tipo da movimentação: entrada (crédito adicionado ao saldo) ou saída (crédito consumido do saldo).',
    example: 'entrada',
  })
  tipo: string;

  @ApiProperty({
    description: 'Quantidade de créditos adicionada ou consumida na movimentação.',
    example: 100,
  })
  quantidade: number;

  @ApiProperty({
    description: 'Saldo resultante de créditos após esta movimentação.',
    example: 250,
  })
  saldoApós: number;

  @ApiProperty({
    description:
      'Origem da movimentação: Pedido (compra de créditos), Tentativa (execução de tarefa) ou Estorno.',
    example: 'Pedido',
  })
  origem: string;

  @ApiProperty({
    description: 'ID da origem (Pedido, Tentativa ou Estorno) associada à movimentação.',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  idDaOrigem: string;

  @ApiProperty({
    description: 'Data e hora em que a movimentação foi registrada.',
    example: '2026-01-03T10:00:00.000Z',
  })
  data: string;
}
