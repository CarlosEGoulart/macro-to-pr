import 'reflect-metadata';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional } from 'class-validator';

/**
 * Parâmetros de query da notificação do webhook do Mercado Pago.
 *
 * O `data.id` (identificador do pagamento no gateway) vem na query string,
 * não no corpo da requisição, conforme a documentação do Mercado Pago.
 */
export class WebhookMercadoPagoQueryDto {
  @ApiProperty({
    description: 'Identificador do pagamento no Mercado Pago (data.id).',
    example: '123456789',
  })
  @IsString()
  @IsNotEmpty()
  'data.id': string;
}

/**
 * Cabeçalhos relevantes da notificação do webhook do Mercado Pago.
 *
 * - `x-signature`: formato `ts=<timestamp>,v1=<hmac-sha256>`
 * - `x-request-id`: id da requisição, parte do manifesto de assinatura
 */
export class WebhookMercadoPagoHeadersDto {
  @ApiProperty({
    description:
      'Assinatura do webhook no formato ts=<timestamp>,v1=<hmac-sha256>.',
    example: 'ts=1742505638683,v1=ced36ab6...',
  })
  @IsString()
  @IsNotEmpty()
  'x-signature': string;

  @ApiPropertyOptional({
    description: 'Id da requisição do Mercado Pago, parte do manifesto.',
    example: 'req-123',
  })
  @IsString()
  @IsOptional()
  'x-request-id'?: string;
}
