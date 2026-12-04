import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { ExecutionsRepository } from './executions.repository.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { TaskPlanStatus } from '../../generated/prisma/client.js';

const CUSTO_EXECUCAO = 1;

/**
 * Serviço de execução de Tarefas (US06).
 *
 * Regras de negócio da Tarefa 2 (CA1):
 * - Só o dono da Tarefa (via Demanda → Projeto → desenvolvedor do token) inicia a execução.
 * - O Plano de Tarefas deve estar aprovado (TaskPlan.status === 'Approved').
 * - Todas as dependências da Tarefa devem estar atendidas (status 'Approved').
 * - O desenvolvedor deve ter saldo suficiente (≥ 1 crédito).
 * - Cria ExecutionAttempt (status Executing, startedAt=now, creditConsumed=1),
 *   debita 1 crédito do CreditBalance e registra CreditMovement (type=Debit, source=ExecutionAttempt),
 *   tudo em uma transação atômica.
 */
@Injectable()
export class ExecutionsService {
  constructor(
    private readonly executionsRepository: ExecutionsRepository,
    private readonly prisma: PrismaService,
  ) {}

  async executarTarefa(taskId: string, developerId: string) {
    // 1. A Tarefa deve existir (com plano, dependências e demanda/projeto).
    const task =
      await this.executionsRepository.findTaskByIdWithPlanAndDependencies(
        taskId,
      );
    if (!task) {
      throw new NotFoundException('Tarefa não encontrada.');
    }

    // 2. Isolamento: só o dono da Tarefa inicia a execução.
    if (
      !task.demand ||
      !task.demand.project ||
      task.demand.project.developerId !== developerId
    ) {
      throw new ForbiddenException(
        'Você não tem permissão para executar esta tarefa.',
      );
    }

    // 3. O Plano de Tarefas deve estar aprovado.
    if (task.plan.status !== TaskPlanStatus.Approved) {
      throw new BadRequestException(
        'O plano de tarefas não está aprovado. A execução só é permitida para planos aprovados.',
      );
    }

    // 4. Todas as dependências da Tarefa devem estar atendidas ('Approved').
    const dependenciasPendentes = task.dependencies.filter(
      (dep) => dep.dependsOnTask.status !== 'Approved',
    );
    if (dependenciasPendentes.length > 0) {
      throw new BadRequestException(
        `Execução impedida: dependências não atendidas - ${dependenciasPendentes
          .map((dep) => dep.dependsOnTask.title)
          .join(', ')}`,
      );
    }

    // 5. Saldo suficiente (≥ 1 crédito).
    const balance =
      await this.executionsRepository.findCreditBalanceByDeveloper(developerId);
    if (!balance || balance.amount < CUSTO_EXECUCAO) {
      throw new BadRequestException(
        'Saldo insuficiente para iniciar a execução. São necessários 1 crédito.',
      );
    }

    // 6. Transação atômica: cria Attempt, debita saldo, registra movimento.
    return this.prisma.$transaction(async (tx) => {
      const attempt =
        await this.executionsRepository.createExecutionAttempt(taskId, tx);

      const balanceAfter = balance.amount - CUSTO_EXECUCAO;
      await this.executionsRepository.debitCreditBalance(
        developerId,
        CUSTO_EXECUCAO,
        tx,
      );
      await this.executionsRepository.createCreditMovementDebit(
        {
          developerId,
          amount: CUSTO_EXECUCAO,
          balanceAfter,
          sourceId: attempt.id,
        },
        tx,
      );

      return attempt;
    });
  }
}
