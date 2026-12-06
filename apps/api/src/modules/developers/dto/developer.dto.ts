import 'reflect-metadata';
import { ApiProperty } from '@nestjs/swagger';

/**
 * Campos básicos de identificação de um Desenvolvedor (resposta de listagem/detalhe).
 * Não expõe credenciais externas (access token, githubAccountId).
 */
export class DeveloperDto {
  @ApiProperty({ description: 'ID do Desenvolvedor', example: '00000000-0000-0000-0000-000000000001' })
  id: string;

  @ApiProperty({ description: 'Email do Desenvolvedor', example: 'dev@email.com' })
  email: string;

  @ApiProperty({ description: 'Nome do Desenvolvedor', example: 'João Silva' })
  name: string;

  @ApiProperty({ description: 'Papel (Developer ou Admin)', example: 'Developer' })
  role: string;

  @ApiProperty({ description: 'Data de criação da conta', example: '2026-01-01T00:00:00Z' })
  createdAt: string;
}
