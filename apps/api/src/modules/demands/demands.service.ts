import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { CreateDemandDto } from './dto/create-demand.dto.js';
import { DemandsRepository } from './demands.repository.js';
import { ProjectsRepository } from '../projects/projects.repository.js';
import { TaskPlanService } from './task-plan.service.js';
import {
  GeneratePlanResponseDto,
  TaskPlanResponseDto,
  ApprovePlanResponseDto,
  RejectPlanResponseDto,
} from './dto/task-plan.dto.js';
import { GerarPrResponseDto } from './dto/gerar-pr.dto.js';
import { TaskPlanStatus } from '../../generated/prisma/client.js';
import { ExecutionResultDecision } from '../../generated/prisma/client.js';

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

  async approvePlan(planId: string, developerId: string) {
    // 1. O plano deve existir (com demanda e projeto para verificar propriedade).
    const taskPlan = await this.demandsRepository.findTaskPlanById(planId);
    if (!taskPlan) {
      throw new NotFoundException('Plano de tarefas não encontrado.');
    }

    // 2. NFR01: o plano deve pertencer ao desenvolvedor autenticado.
    if (
      !taskPlan.demand ||
      !taskPlan.demand.project ||
      taskPlan.demand.project.developerId !== developerId
    ) {
      throw new ForbiddenException(
        'Você não tem permissão para aprovar este plano.',
      );
    }

    // 3. O plano deve estar em status Generated.
    if (taskPlan.status !== TaskPlanStatus.Generated) {
      throw new BadRequestException(
        'Somente planos em status "Gerado" podem ser aprovados.',
      );
    }

    // 4. Aprova em transação atômica (TaskPlan → Approved, Demand → PlanApproved, Task → Eligible).
    const updated = await this.demandsRepository.approveTaskPlan(planId);
    if (!updated) {
      throw new NotFoundException('Plano de tarefas não encontrado.');
    }

    return { plan: updated } as ApprovePlanResponseDto;
  }

  async rejectPlan(planId: string, developerId: string, rejectionReason: string) {
    // 1. O plano deve existir (com demanda e projeto para verificar propriedade).
    const taskPlan = await this.demandsRepository.findTaskPlanById(planId);
    if (!taskPlan) {
      throw new NotFoundException('Plano de tarefas não encontrado.');
    }

    // 2. NFR01: o plano deve pertencer ao desenvolvedor autenticado.
    if (
      !taskPlan.demand ||
      !taskPlan.demand.project ||
      taskPlan.demand.project.developerId !== developerId
    ) {
      throw new ForbiddenException(
        'Você não tem permissão para rejeitar este plano.',
      );
    }

    // 3. O plano deve estar em status Generated.
    if (taskPlan.status !== TaskPlanStatus.Generated) {
      throw new BadRequestException(
        'Somente planos em status "Gerado" podem ser rejeitados.',
      );
    }

    // 4. Rejeita em transação atômica (TaskPlan → Rejected, Demand → AwaitingNewPlan).
    const updated = await this.demandsRepository.rejectTaskPlan(
      planId,
      rejectionReason,
    );
    if (!updated) {
      throw new NotFoundException('Plano de tarefas não encontrado.');
    }

    return { plan: updated } as RejectPlanResponseDto;
  }

  /**
   * Gera o Pull Request final de uma Demanda (US10 — CA1).
   *
   * - Valida isolamento: apenas o dono da Demanda pode gerar o PR.
   * - Verifica que todas as Tarefas do Plano aprovado possuem Resultado
   *   de execução aprovado (última tentativa aprovada de cada Tarefa).
   * - Agrega o diff da última tentativa aprovada de cada Tarefa em ordem do Plano.
   * - Cria o Pull Request no Repositório associado (stub: chamada real ao GitHub
   *   fica para implementação posterior; gera referência determinística para CA1).
   * - Persiste a referência do PR (número/URL) na entidade Demand existente.
   */
  async gerarPullRequestFinal(
    demandId: string,
    developerId: string,
  ): Promise<GerarPrResponseDto> {
    // 1. A demanda deve existir, com tarefas e resultados carregados.
    const demand =
      await this.demandsRepository.findDemandByIdWithTasksAndResults(demandId);
    if (!demand) {
      throw new NotFoundException('Demanda não encontrada.');
    }

    // 2. Isolamento: a demanda deve pertencer ao desenvolvedor autenticado.
    if (!demand.project || demand.project.developerId !== developerId) {
      throw new ForbiddenException(
        'Você não tem permissão para gerar o PR desta demanda.',
      );
    }

    // 3 (CA4 — Idempotência): se já existe um Pull Request final para esta
    //    Demanda, não cria um segundo PR nem chama o GitHub. Redireciona o
    //    desenvolvedor ao PR já existente.
    const prExistente = await this.demandsRepository.findPrReferenceByDemandId(
      demandId,
    );
    if (prExistente) {
      return prExistente as GerarPrResponseDto;
    }

    // 4. Todas as Tarefas do Plano aprovado devem possuir Resultado aprovado.
    //    Percorre TODAS as tarefas e coleta as que não possuem Resultado de
    //    execução aprovado. Se houver impedidoras, lança um único
    //    BadRequestException com a lista (CA2). Só agrega os diffs quando
    //    nenhuma tarefa impede a geração (CA1).
    const tarefasImpedidoras: Array<{ id: string; title: string }> = [];
    for (const task of demand.tasks) {
      const possuiResultadoAprovado = task.executionAttempts.some(
        (attempt) =>
          attempt.result?.decision === ExecutionResultDecision.Approved,
      );
      if (!possuiResultadoAprovado) {
        tarefasImpedidoras.push({ id: task.id, title: task.title });
      }
    }

    if (tarefasImpedidoras.length > 0) {
      throw new BadRequestException({
        message:
          'Não é possível gerar o Pull Request: existem tarefas sem resultado de execução aprovado.',
        tarefasImpedidoras,
      });
    }

    // 5. Agrega o diff da última tentativa aprovada de cada Tarefa,
    //    em ordem do Plano (alcançado apenas quando não há tarefas impedidoras).
    const diffs: string[] = demand.tasks.map((task) => {
      const tentativaAprovada = task.executionAttempts.find(
        (attempt) =>
          attempt.result?.decision === ExecutionResultDecision.Approved,
      );
      if (!tentativaAprovada || !tentativaAprovada.result) {
        // Defensivo: não alcançável pois a validação acima garante que toda
        // tarefa possui resultado aprovado.
        throw new BadRequestException(
          `Tarefa "${task.title}" não possui resultado de execução aprovado.`,
        );
      }
      return JSON.stringify(tentativaAprovada.result.diff);
    });

    const _diffAgregado = diffs.join('\n');

    // 6. Cria o Pull Request no Repositório associado.
    // TODO #12: substituir por chamada real à API do GitHub usando o token
    // da Conta GitHub do Desenvolvedor (vinculada em US01 / Issue #3).
    let githubPrNumber: number;
    let githubPrUrl: string;
    try {
      // Simulação de chamada externa ao GitHub. Em ambiente de teste, a
      // variável MACRO2PR_FORCE_GITHUB_PR_FAILURE força uma falha para
      // cobrir o CA5 (repositório indisponível/sem acesso).
      if (process.env.MACRO2PR_FORCE_GITHUB_PR_FAILURE === 'true') {
        throw new Error('GitHub API indisponível: repositório sem acesso.');
      }
      githubPrNumber = 1;
      githubPrUrl = `https://github.com/${demand.project.repository?.fullName ?? 'owner/repo'}/pull/${githubPrNumber}`;
    } catch (error) {
      // CA5: nenhum trabalho aprovado é perdido (os status das tarefas e
      // resultados aprovados se mantêm). Apenas registra o estado de falha
      // na Demanda e informa o desenvolvedor, para que possa fazer retry
      // após o impedimento ser resolvido.
      const reason = error instanceof Error ? error.message : String(error);
      await this.demandsRepository.updateDemandPrFailure(demandId, reason);
      throw new BadRequestException({
        message:
          'Não foi possível criar o Pull Request no Repositório associado. O estado de falha foi registrado na Demanda; tente novamente após resolver o impedimento.',
        failureReason: reason,
      });
    }

    // 7. Persiste a referência do PR na Demanda e limpa qualquer estado de falha anterior.
    await this.demandsRepository.updateDemandPrReference(
      demandId,
      githubPrNumber,
      githubPrUrl,
    );

    return { githubPrNumber, githubPrUrl } as GerarPrResponseDto;
  }
}
