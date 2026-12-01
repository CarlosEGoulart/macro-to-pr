import 'reflect-metadata';
import { ApiProperty } from '@nestjs/swagger';

export class CreditPackageResponseDto {
  @ApiProperty({
    description: 'ID do Pacote de créditos.',
    example: '00000000-0000-0000-0000-000000000100',
  })
  id: string;

  @ApiProperty({
    description: 'Nome do Pacote de créditos.',
    example: 'Pacote Starter',
  })
  name: string;

  @ApiProperty({
    description: 'Quantidade de créditos do pacote.',
    example: 100,
  })
  creditsAmount: number;

  @ApiProperty({
    description: 'Preço do pacote em centavos.',
    example: 4990,
  })
  priceCents: number;

  @ApiProperty({
    description: 'Indica se o pacote está ativo e disponível para compra.',
    example: true,
  })
  active: boolean;

  @ApiProperty({
    description: 'Ordem de exibição do pacote na listagem.',
    example: 1,
  })
  sortOrder: number;
}
