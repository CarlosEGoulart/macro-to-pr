import 'reflect-metadata';
import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty } from 'class-validator';

/**
 * Corpo da requisição de POST /credit-orders/:id/pagamento.
 *
 * O servidor recebe apenas `token`, `payment_method_id` e `identificação`
 * do navegador. O valor (transaction_amount) NUNCA vem do corpo: é lido do
 * banco (priceCens do CreditOrder) pelo serviço.
 */
export class CobrarPagamentoDto {
  @ApiProperty({
    description: 'Token do cartão gerado pelo Card Payment Brick do Mercado Pago.',
    example: 'card-token-abc',
  })
  @IsString()
  @IsNotEmpty()
  token: string;

  @ApiProperty({
    description: 'ID do meio de pagamento (ex.: visa, mastercard).',
    example: 'visa',
  })
  @IsString()
  @IsNotEmpty()
  payment_method_id: string;

  @ApiProperty({
    description: 'Identificação do pagador (CPF).',
    example: '12345678900',
  })
  @IsString()
  @IsNotEmpty()
  identificação: string;
}
