import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  DemandStatus,
  ExecutionAttemptStatus,
  PriorityDemand,
  TaskPlanStatus,
  TaskStatus,
  TypeDemand,
} from '../../generated/prisma/client.js';

@Injectable()
export class DemandsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: {
    title: string;
    description: string;
    type: TypeDemand;
    priority: PriorityDemand;
    projectId: string;
  }) {
    const { title, description, type, priority, projectId } = data;
    return this.prisma.demand.create({
      data: { title, description, type, priority, projectId },
    });
  }

  async findDemandById(id: string) {
    return this.prisma.demand.findUnique({
      where: { id },
      include: { project: { include: { repository: true } } },
    });
  }

  async findDemandByIdAndDeveloper(id: string, developerId: string) {
    return this.prisma.demand.findUnique({
      where: { id },
      include: { project: { select: { developerId: true } } },
    });
  }

  async findTaskPlanById(planId: string) {
    return this.prisma.taskPlan.findUnique({
      where: { id: planId },
      include: {
        demand: {
          include: {
            project: { select: { developerId: true } },
          },
        },
        tasks: {
          orderBy: { order: 'asc' },
          include: {
            dependencies: {
              select: { dependsOnTaskId: true },
            },
          },
        },
      },
    });
  }

  async approveTaskPlan(planId: string) {
    return this.prisma.$transaction(async (prisma) => {
      const plan = await prisma.taskPlan.findUnique({
        where: { id: planId },
        select: { demandId: true },
      });
      if (!plan) {
        return null;
      }

      await prisma.taskPlan.update({
        where: { id: planId },
        data: {
          status: TaskPlanStatus.Approved,
          approvedAt: new Date(),
        },
      });

      await prisma.demand.update({
        where: { id: plan.demandId },
        data: {
          status: DemandStatus.PlanApproved,
        },
      });

      await prisma.task.updateMany({
        where: { planId },
        data: {
          status: TaskStatus.Eligible,
        },
      });

      return prisma.taskPlan.findUnique({
        where: { id: planId },
        include: {
          tasks: {
            orderBy: { order: 'asc' },
          },
        },
      });
    });
  }

  async rejectTaskPlan(planId: string, rejectionReason: string) {
    return this.prisma.$transaction(async (prisma) => {
      const plan = await prisma.taskPlan.findUnique({
        where: { id: planId },
        select: { demandId: true },
      });
      if (!plan) {
        return null;
      }

      await prisma.taskPlan.update({
        where: { id: planId },
        data: {
          status: TaskPlanStatus.Rejected,
          rejectionReason,
          rejectedAt: new Date(),
        },
      });

      await prisma.demand.update({
        where: { id: plan.demandId },
        data: {
          status: DemandStatus.AwaitingNewPlan,
        },
      });

      return prisma.taskPlan.findUnique({
        where: { id: planId },
        include: {
          tasks: {
            orderBy: { order: 'asc' },
          },
        },
      });
    });
  }

  async createTaskPlan(data: { demandId: string }) {
    return this.prisma.taskPlan.create({
      data: {
        demandId: data.demandId,
        status: TaskPlanStatus.Generated,
      },
    });
  }

  async createTask(data: {
    title: string;
    description: string;
    demandId: string;
    planId: string;
    order: number;
  }) {
    return this.prisma.task.create({
      data: {
        title: data.title,
        description: data.description,
        demandId: data.demandId,
        planId: data.planId,
        order: data.order,
        status: TaskStatus.Pending,
      },
    });
  }

  async createTaskDependency(data: {
    taskId: string;
    dependsOnTaskId: string;
  }) {
    return this.prisma.taskDependency.create({
      data: {
        taskId: data.taskId,
        dependsOnTaskId: data.dependsOnTaskId,
      },
    });
  }

  async updateDemandStatus(id: string, status: DemandStatus) {
    return this.prisma.demand.update({
      where: { id },
      data: { status },
    });
  }

  /**
   * Busca a Demanda pelo id, incluindo o projeto (para isolamento de propriedade)
   * e as Tarefas ordenadas por `order` com suas Tentativas de execução
   * concluídas e respectivos Resultados de execução.
   * Retorna null quando a demanda não existe.
   */
  async findDemandByIdWithTasksAndResults(demandId: string) {
    return this.prisma.demand.findUnique({
      where: { id: demandId },
      include: {
        project: { include: { repository: true } },
        tasks: {
          orderBy: { order: 'asc' },
          include: {
            executionAttempts: {
              where: { status: ExecutionAttemptStatus.CompletedWithResult },
              include: { result: true },
              orderBy: { startedAt: 'desc' },
            },
          },
        },
      },
    });
  }

  /**
   * Busca a referência do Pull Request final já existente para a Demanda.
   * Retorna { githubPrNumber, githubPrUrl } quando há um PR já persistido,
   * ou null quando ainda não existe nenhum PR para esta demanda.
   */
  async findPrReferenceByDemandId(demandId: string) {
    const demand = await this.prisma.demand.findUnique({
      where: { id: demandId },
      select: { githubPrNumber: true, githubPrUrl: true },
    });
    if (!demand) {
      return null;
    }
    if (demand.githubPrNumber === null || demand.githubPrUrl === null) {
      return null;
    }
    return {
      githubPrNumber: demand.githubPrNumber,
      githubPrUrl: demand.githubPrUrl,
    };
  }

  /**
   * Persiste a referência do Pull Request (número e URL) na Demanda
   * e limpa qualquer estado de falha previamente registrado.
   * Retorna a Demanda atualizada.
   */
  async updateDemandPrReference(
    demandId: string,
    githubPrNumber: number,
    githubPrUrl: string,
  ) {
    return this.prisma.demand.update({
      where: { id: demandId },
      data: {
        githubPrNumber,
        githubPrUrl,
        prFailureReason: null,
      },
    });
  }

  /**
   * Persiste o estado de falha da criação do Pull Request na Demanda,
   * preenchendo o campo `prFailureReason` com o motivo do erro.
   * Retorna a Demanda atualizada.
   */
  async updateDemandPrFailure(demandId: string, failureReason: string) {
    return this.prisma.demand.update({
      where: { id: demandId },
      data: {
        prFailureReason: failureReason,
      },
    });
  }

  async findTaskPlansByDemand(demandId: string) {
    return this.prisma.taskPlan.findMany({
      where: { demandId },
      orderBy: { createdAt: 'desc' },
      include: {
        tasks: {
          orderBy: { order: 'asc' },
          include: {
            dependencies: {
              select: { dependsOnTaskId: true },
            },
          },
        },
      },
    });
  }

  async createTaskPlanAndTasks(
    demandId: string,
    tasks: Array<{
      title: string;
      description: string;
      order: number;
      dependsOnTitles: string[];
    }>,
  ) {
    return this.prisma.$transaction(async (prisma) => {
      const plan = await prisma.taskPlan.create({
        data: { demandId, status: TaskPlanStatus.Generated },
      });

      const createdTasks = await Promise.all(
        tasks.map((t) =>
          prisma.task.create({
            data: {
              title: t.title,
              description: t.description,
              demandId,
              planId: plan.id,
              order: t.order,
              status: TaskStatus.Pending,
            },
          }),
        ),
      );

      const titleToId = new Map(
        tasks.map((t, i) => [t.title, createdTasks[i].id]),
      );

      const dependencyPromises: Promise<unknown>[] = [];
      for (let i = 0; i < tasks.length; i++) {
        for (const depTitle of tasks[i].dependsOnTitles) {
          const dependsOnId = titleToId.get(depTitle);
          if (dependsOnId) {
            dependencyPromises.push(
              prisma.taskDependency.create({
                data: {
                  taskId: createdTasks[i].id,
                  dependsOnTaskId: dependsOnId,
                },
              }),
            );
          }
        }
      }
      await Promise.all(dependencyPromises);

      await prisma.demand.update({
        where: { id: demandId },
        data: { status: DemandStatus.AwaitingPlanApproval },
      });

      return { plan, tasks: createdTasks };
    });
  }
}
