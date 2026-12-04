import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

/**
 * Repositório de consulta de Saldo.
 * Encapsula a query Prisma sobre CreditBalance (arquitetura: Controller -> Service -> Repository).
 */
@Injectable()
export class SaldoRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findBalanceByDeveloperId(developerId: string) {
    return this.prisma.creditBalance.findUnique({
      where: { developerId },
    });
  }
}
