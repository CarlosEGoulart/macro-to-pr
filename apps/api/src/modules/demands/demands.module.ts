import { Module } from '@nestjs/common';
import { DemandsController } from './demands.controller.js';
import { PlansController } from './plans.controller.js';
import { DemandsService } from './demands.service.js';
import { DemandsRepository } from './demands.repository.js';
import { TaskPlanService } from './task-plan.service.js';
import { ProjectsModule } from '../projects/projects.module.js';
import { PrismaModule } from '../../prisma/prisma.module.js';

@Module({
  imports: [PrismaModule, ProjectsModule],
  controllers: [DemandsController, PlansController],
  providers: [DemandsService, DemandsRepository, TaskPlanService],
})
export class DemandsModule {}
