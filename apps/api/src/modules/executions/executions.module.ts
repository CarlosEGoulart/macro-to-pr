import { Module } from '@nestjs/common';
import { ExecutionsController } from './executions.controller.js';
import { ExecutionsService } from './executions.service.js';
import { ExecutionsRepository } from './executions.repository.js';
import { PrismaModule } from '../../prisma/prisma.module.js';

@Module({
  imports: [PrismaModule],
  controllers: [ExecutionsController],
  providers: [ExecutionsService, ExecutionsRepository],
})
export class ExecutionsModule {}
