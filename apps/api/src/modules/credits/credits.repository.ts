import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class CreditsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findCreditPackageById(packageId: string) {
    return this.prisma.creditPackage.findUnique({
      where: { id: packageId },
    });
  }

  async findCreditOrderByDeveloperAndPackage(
    developerId: string,
    packageId: string,
  ) {
    return this.prisma.creditOrder.findFirst({
      where: {
        developerId,
        packageId,
        status: 'AwaitingPayment',
      },
    });
  }

  async findCreditOrderById(id: string, developerId: string) {
    return this.prisma.creditOrder.findUnique({
      where: { id, developerId },
    });
  }

  async createCreditOrder(data: {
    developerId: string;
    packageId: string;
    creditsAmount: number;
    priceCents: number;
  }) {
    return this.prisma.creditOrder.create({
      data: {
        developerId: data.developerId,
        packageId: data.packageId,
        creditsAmount: data.creditsAmount,
        priceCents: data.priceCents,
      },
    });
  }

  async findActiveCreditPackages() {
    return this.prisma.creditPackage.findMany({
      where: { active: true },
      orderBy: { sortOrder: 'asc' },
    });
  }
}
