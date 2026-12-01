import 'reflect-metadata';
import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsUUID } from 'class-validator';

export class CreateCreditOrderDto {
  @ApiProperty({
    description: 'ID do Pacote de créditos a ser comprado.',
    example: '00000000-0000-0000-0000-000000000100',
  })
  @IsUUID()
  @IsNotEmpty()
  packageId: string;
}
