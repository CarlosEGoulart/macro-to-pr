import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { CreateDemandDto } from './dto/create-demand.dto.js';
import { DemandsRepository } from './demands.repository.js';
import { ProjectsRepository } from '../projects/projects.repository.js';
import { TaskPlanService } from './task-plan.service.js';
import { GeneratePlanResponseDto, TaskPlanResponseDto } from './dto/task-plan.dto.js';

@Injectable()
export class DemandsService {
  constructor(
    private readonly demandsRepository: DemandsRepository,
    private readonly projectsRepository: ProjectsRepository,
    private readonly taskPlanService: TaskPlanService,
  ) {}

  async create(createDemandDto: CreateDemandDto, developerId: string) {
    // CA3: a Demanda só pode ser criada em um Projeto que pertence ao
    // desenvolvedor autenticado. Consulta o Projeto pelo projectId e
    // impede a criação quando o Projeto não existir ou não pertencer ao
    // developerId do desenvolvedor autenticado.
    const project = await this.projectsRepository.findProjectByIdAndDeveloper(
      createDemandDto.projectId,
      developerId,
    );

    if (!project || project.developerId !== developerId) {
      throw new ForbiddenException(
        'Você não tem permissão para criar uma demanda neste projeto.',
      );
    }

    return this.demandsRepository.create({
      title: createDemandDto.title,
      description: createDemandDto.description,
      type: createDemandDto.type,
      priority: createDemandDto.priority,
      projectId: createDemandDto.projectId,
    });
  }

  async findDemandById(id: string) {
    const demand = await this.demandsRepository.findDemandById(id);
    if (!demand) {
      throw new NotFoundException('Demanda não encontrada.');
    }
    return demand;
  }

  async generatePlan(demandId: string, developerId: string) {
    // 1. A demanda deve existir.
    const demand = await this.demandsRepository.findDemandByIdAndDeveloper(
      demandId,
      developerId,
    );
    if (!demand) {
      throw new NotFoundException('Demanda não encontrada.');
    }

    // NFR01: a demanda deve pertencer ao desenvolvedor autenticado.
    if (!demand.project || demand.project.developerId !== developerId) {
      throw new ForbiddenException(
        'Você não tem permissão para gerar um plano nesta demanda.',
      );
    }

    // 2. Delega a geração ao TaskPlanService (valida Draft, título/descrição,
    // chama a IA NVIDIA e persiste plano + tarefas + dependências).
    const { plan } = await this.taskPlanService.generatePlan(demandId);

    // 3. Retorna o plano completo com tarefas e dependências.
    const taskPlan = await this.demandsRepository.findTaskPlanById(plan.id);
    if (!taskPlan) {
      throw new NotFoundException('Plano de tarefas não encontrado após geração.');
    }

    return { plan: taskPlan } as GeneratePlanResponseDto;
  }

  async getPlansByDemand(demandId: string, developerId: string) {
    // 1. A demanda deve existir.
    const demand = await this.demandsRepository.findDemandByIdAndDeveloper(
      demandId,
      developerId,
    );
    if (!demand) {
      throw new NotFoundException('Demanda não encontrada.');
    }

    // NFR01: a demanda deve pertencer ao desenvolvedor autenticado.
    if (!demand.project || demand.project.developerId !== developerId) {
      throw new ForbiddenException(
        'Você não tem permissão para listar os planos desta demanda.',
      );
    }

    // 2. Lista os planos da demanda (incluindo rejeitados).
    return this.demandsRepository.findTaskPlansByDemand(demandId) as unknown as TaskPlanResponseDto[];
  }
}
