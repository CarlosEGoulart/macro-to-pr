import { Module } from '@nestjs/common';
import { DevelopersController } from './developers.controller.js';
import { DevelopersService } from './developers.service.js';
import { DevelopersRepository } from './developers.repository.js';
import { PrismaModule } from '../../prisma/prisma.module.js';

@Module({
  imports: [PrismaModule],
  controllers: [DevelopersController],
  providers: [DevelopersService, DevelopersRepository],
})
export class DevelopersModule {}
