import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

/**
 * Repositório de Desenvolvedores. Encapsula queries Prisma sobre a entidade `Developer`.
 */
@Injectable()
export class DevelopersRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findManyDevelopers(
    q: string | undefined,
    skip: number,
    take: number,
  ) {
    return this.prisma.developer.findMany({
      where: this.buildWhere(q),
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take,
    });
  }

  async findDeveloperById(id: string) {
    return this.prisma.developer.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        createdAt: true,
      },
    });
  }

  private buildWhere(q?: string) {
    if (!q) {
      return {};
    }
    return {
      OR: [
        { email: { contains: q, mode: 'insensitive' as const } },
        { name: { contains: q, mode: 'insensitive' as const } },
      ],
    };
  }
}
