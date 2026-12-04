import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  ExecutionAttemptStatus,
  MovementType,
  MovementSource,
} from '../../generated/prisma/client.js';
import { PrismaClient } from '../../generated/prisma/client.js';

type TxClient = Omit<
  PrismaClient,
  '$connect' | '$disconnect' | '$on' | '$use' | '$extends'
>;

/**
 * Repositório de Tentativas de execução.
 * Encapsula as queries Prisma sobre ExecutionAttempt, Task, TaskDependency,
 * TaskPlan, CreditBalance e CreditMovement (arquitetura: Controller → Service → Repository).
 */
@Injectable()
export class ExecutionsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Busca a Tarefa pelo id, incluindo o Plano (com status), as dependências
   * (tarefas das quais esta tarefa depende) e a demanda/projeto para isolamento.
   * Retorna null quando a tarefa não existe.
   */
  async findTaskByIdWithPlanAndDependencies(taskId: string) {
    return this.prisma.task.findUnique({
      where: { id: taskId },
      include: {
        plan: {
          select: { id: true, status: true, demandId: true },
        },
        dependencies: {
          include: {
            dependsOnTask: {
              select: { id: true, status: true, title: true },
            },
          },
        },
        demand: {
          include: {
            project: { select: { id: true, developerId: true } },
          },
        },
      },
    });
  }

  /**
   * Cria uma ExecutionAttempt em status `Executing`, com startedAt=now,
   * creditConsumed=1 e creditRefunded=0. Aceita cliente transacional opcional.
   */
  async createExecutionAttempt(
    taskId: string,
    tx: TxClient = this.prisma,
  ) {
    return tx.executionAttempt.create({
      data: {
        taskId,
        status: ExecutionAttemptStatus.Executing,
        startedAt: new Date(),
        creditConsumed: 1,
        creditRefunded: 0,
      },
    });
  }

  /**
   * Busca o CreditBalance de um desenvolvedor. Aceita cliente transacional opcional.
   */
  async findCreditBalanceByDeveloper(
    developerId: string,
    tx: TxClient = this.prisma,
  ) {
    return tx.creditBalance.findUnique({
      where: { developerId },
    });
  }

  /**
   * Debita `amount` do CreditBalance do desenvolvedor (atualiza o saldo).
   * Retorna o saldo já atualizado. Aceita cliente transacional opcional.
   */
  async debitCreditBalance(
    developerId: string,
    amount: number,
    tx: TxClient = this.prisma,
  ) {
    return tx.creditBalance.update({
      where: { developerId },
      data: {
        amount: {
          decrement: amount,
        },
      },
    });
  }

  /**
   * Cria um CreditMovement de débito (type=Debit, source=ExecutionAttempt)
   * para o desenvolvedor. Aceita cliente transacional opcional.
   */
  async createCreditMovementDebit(
    data: {
      developerId: string;
      amount: number;
      balanceAfter: number;
      sourceId: string;
    },
    tx: TxClient = this.prisma,
  ) {
    return tx.creditMovement.create({
      data: {
        developerId: data.developerId,
        type: MovementType.Debit,
        amount: data.amount,
        balanceAfter: data.balanceAfter,
        source: MovementSource.ExecutionAttempt,
        sourceId: data.sourceId,
      },
    });
  }
}
