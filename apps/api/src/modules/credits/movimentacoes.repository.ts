import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

/**
 * Repositório de consulta de Movimentações de Créditos.
 * Encapsula a query Prisma sobre CreditMovement (arquitetura: Controller -> Service -> Repository).
 */
@Injectable()
export class MovimentacoesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findMovimentacoesByDeveloperId(developerId: string) {
    return this.prisma.creditMovement.findMany({
      where: { developerId },
      orderBy: { createdAt: 'desc' },
    });
  }
}
