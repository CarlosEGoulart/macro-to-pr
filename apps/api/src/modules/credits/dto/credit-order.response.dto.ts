import 'reflect-metadata';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CreditOrderStatus } from '../../../generated/prisma/client.js';

export class CreditOrderResponseDto {
  @ApiProperty({
    description: 'ID do Pedido de créditos.',
    example: '00000000-0000-0000-0000-000000000200',
  })
  id: string;

  @ApiProperty({
    description: 'ID do desenvolvedor dono do pedido.',
    example: '00000000-0000-0000-0000-000000000100',
  })
  developerId: string;

  @ApiProperty({
    description: 'ID do Pacote de créditos comprado.',
    example: '00000000-0000-0000-0000-000000000100',
  })
  packageId: string;

  @ApiProperty({
    description: 'Quantidade de créditos do pacote (cópia no momento da criação).',
    example: 100,
  })
  creditsAmount: number;

  @ApiProperty({
    description: 'Preço do pacote em centavos (cópia no momento da criação).',
    example: 4990,
  })
  priceCents: number;

  @ApiProperty({
    description: 'Status do pedido.',
    enum: CreditOrderStatus,
    example: CreditOrderStatus.AwaitingPayment,
  })
  status: CreditOrderStatus;

  @ApiPropertyOptional({
    description: 'Data de criação do pedido.',
    example: '2026-11-29T00:00:00.000Z',
  })
  createdAt: Date;

  @ApiPropertyOptional({
    description: 'Data de confirmação do pagamento (nulo enquanto aguardando pagamento).',
    example: null,
  })
  paidAt?: Date | null;
}
