import 'reflect-metadata';
import { ApiProperty } from '@nestjs/swagger';

/**
 * Resposta de POST /webhooks/mercadopago.
 *
 * Confirma que a notificação do webhook foi recebida. O Mercado Pago
 * espera um `200 OK` rápido para não reenviar a notificação.
 */
export class WebhookMercadoPagoResponseDto {
  @ApiProperty({
    description: 'Indica que a notificação foi recebida pelo servidor.',
    example: true,
  })
  received: boolean;
}
