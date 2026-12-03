import 'reflect-metadata';
import { ApiProperty } from '@nestjs/swagger';
import { PaymentStatus } from '../../../generated/prisma/client.js';

/**
 * Resposta de POST /credit-orders/:id/pagamento.
 *
 * Devolve o Payment criado com o `gatewayPaymentId` preenchido pela resposta
 * do gateway e o `amountCents` proveniente do banco (não do navegador).
 */
export class PagamentoCriadoResponseDto {
  @ApiProperty({
    description: 'ID do Payment criado.',
    example: '00000000-0000-0000-0000-000000000600',
  })
  id: string;

  @ApiProperty({
    description: 'ID do Pedido de crédito associado.',
    example: '00000000-0000-0000-0000-000000000500',
  })
  creditOrderId: string;

  @ApiProperty({
    description: 'Identificador do pagamento no gateway (gatewayPaymentId).',
    example: 'gateway-payment-123',
  })
  gatewayPaymentId: string;

  @ApiProperty({
    description: 'Valor cobrado em centavos (do banco, nunca do navegador).',
    example: 4990,
  })
  amountCents: number;

  @ApiProperty({
    description: 'Status do pagamento.',
    enum: PaymentStatus,
    example: PaymentStatus.AwaitingConfirmation,
  })
  status: PaymentStatus;

  @ApiProperty({
    description: 'Data de criação do pagamento.',
    example: '2026-12-03T00:00:00.000Z',
  })
  createdAt: Date;
}
