import { Module } from '@nestjs/common';
import { SaldoController } from './saldo.controller.js';
import { SaldoService } from './saldo.service.js';
import { SaldoRepository } from './saldo.repository.js';
import { PrismaModule } from '../../prisma/prisma.module.js';

@Module({
  imports: [PrismaModule],
  controllers: [SaldoController],
  providers: [SaldoService, SaldoRepository],
})
export class SaldoModule {}
