import { Module } from '@nestjs/common';
import { MovimentacoesController } from './movimentacoes.controller.js';
import { MovimentacoesService } from './movimentacoes.service.js';
import { MovimentacoesRepository } from './movimentacoes.repository.js';
import { PrismaModule } from '../../prisma/prisma.module.js';

@Module({
  imports: [PrismaModule],
  controllers: [MovimentacoesController],
  providers: [MovimentacoesService, MovimentacoesRepository],
})
export class MovimentacoesModule {}
