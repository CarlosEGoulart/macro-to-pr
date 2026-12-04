import 'reflect-metadata';
import { ApiProperty } from '@nestjs/swagger';

/**
 * Resposta de GET /pagamentos/configuracao.
 *
 * Entrega a Public Key do gateway de pagamento (Mercado Pago) para o frontend
 * inicializar o Card Payment Brick. O valor nunca vem do repositório: é lido
 * da variável de ambiente PAGAMENTO_PUBLIC_KEY via ConfigService.
 */
export class PagamentoConfiguracaoResponseDto {
  @ApiProperty({
    description:
      'Chave pública do gateway de pagamento (Mercado Pago), usada pelo Card Payment Brick no frontend.',
    example: 'TEST-PUBLIC-KEY-12345',
  })
  publicKey: string;
}
