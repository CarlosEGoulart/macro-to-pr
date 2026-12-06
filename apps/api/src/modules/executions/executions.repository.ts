import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  ExecutionAttemptStatus,
  ExecutionResultDecision,
  MovementType,
  MovementSource,
} from '../../generated/prisma/client.js';
import { PrismaClient } from '../../generated/prisma/client.js';
import { CUSTO_EXECUCAO } from './execution-credit.constant.js';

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

  /**
   * Busca a ExecutionAttempt em status `Executing` de uma tarefa,
   * incluindo task → demand → project para validação de isolamento.
   * Aceita cliente transacional opcional.
   */
  async findExecutingAttemptByTaskId(
    taskId: string,
    tx: TxClient = this.prisma,
  ) {
    return tx.executionAttempt.findFirst({
      where: { taskId, status: ExecutionAttemptStatus.Executing },
      include: {
        task: {
          include: {
            demand: {
              include: {
                project: { select: { id: true, developerId: true } },
              },
            },
          },
        },
      },
    });
  }

  /**
   * Reembolsa `amount` ao CreditBalance do desenvolvedor (incrementa o saldo).
   * Aceita cliente transacional opcional.
   */
  async refundCreditBalance(
    developerId: string,
    amount: number,
    tx: TxClient = this.prisma,
  ) {
    return tx.creditBalance.update({
      where: { developerId },
      data: {
        amount: {
          increment: amount,
        },
      },
    });
  }

  /**
   * Cria um CreditMovement de estorno (type=Credit, source=Refund)
   * para o desenvolvedor. Aceita cliente transacional opcional.
   */
  async createCreditMovementRefund(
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
        type: MovementType.Credit,
        amount: data.amount,
        balanceAfter: data.balanceAfter,
        source: MovementSource.Refund,
        sourceId: data.sourceId,
      },
    });
  }

  /**
   * Inicia a execução de uma tarefa com débito de crédito,
   * dentro de uma transação atômica.
   *
   * - Cria ExecutionAttempt (status Executing, creditConsumed=1, creditRefunded=0).
   * - Debita CUSTO_EXECUCAO do CreditBalance.
   * - Registra CreditMovement (type=Debit, source=ExecutionAttempt).
   */
  async iniciarExecucaoComDebito(
    taskId: string,
    developerId: string,
    balanceAmount: number,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const attempt = await this.createExecutionAttempt(taskId, tx);

      const balanceAfter = balanceAmount - CUSTO_EXECUCAO;
      await this.debitCreditBalance(developerId, CUSTO_EXECUCAO, tx);
      await this.createCreditMovementDebit(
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

  /**
   * Valida o isolamento de propriedade da tentativa: apenas o desenvolvedor
   * dono do projeto da demanda da tarefa pode finalizar a tentativa.
   * Lança `Error` quando o desenvolvedor não é o dono do projeto.
   */
  private validateProjectOwnership(
    attempt: {
      task?: {
        demand?: {
          project?: { developerId: string } | null;
        } | null;
      } | null;
    },
    developerId: string,
  ) {
    if (
      !attempt.task ||
      !attempt.task.demand ||
      !attempt.task.demand.project ||
      attempt.task.demand.project.developerId !== developerId
    ) {
      throw new Error(
        'Você não tem permissão para finalizar esta tentativa de execução.',
      );
    }
  }

  /**
   * Finaliza uma ExecutionAttempt como falha com reembolso de crédito,
   * dentro de uma transação atômica.
   *
   * - Encontra a Attempt em `Executing` da tarefa.
   * - Valida isolamento: apenas o dono do projeto pode finalizar.
   * - Marca a Attempt como `Failed`, registra `failureReason` e `creditRefunded=1`.
   * - Reembolsa o saldo do desenvolvedor.
   * - Registra CreditMovement de estorno (type=Credit, source=Refund).
   * - Nenhum ExecutionResult é criado.
   */
  async finalizarAttemptComoFalhaComReembolso(
    taskId: string,
    failureReason: string,
    developerId: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const attempt = await this.findExecutingAttemptByTaskId(taskId, tx);
      if (!attempt) {
        throw new Error(
          'Nenhuma tentativa de execução em andamento encontrada para esta tarefa.',
        );
      }

      this.validateProjectOwnership(attempt, developerId);

      const balanceBefore = await this.findCreditBalanceByDeveloper(
        developerId,
        tx,
      );

      // Marca a tentativa como falhada com reembolso.
      const updatedAttempt = await tx.executionAttempt.update({
        where: { id: attempt.id },
        data: {
          status: ExecutionAttemptStatus.Failed,
          finishedAt: new Date(),
          failureReason,
          creditRefunded: 1,
        },
      });

      const balanceAfter = (balanceBefore?.amount ?? 0) + CUSTO_EXECUCAO;
      await this.refundCreditBalance(developerId, CUSTO_EXECUCAO, tx);

      await this.createCreditMovementRefund(
        {
          developerId,
          amount: CUSTO_EXECUCAO,
          balanceAfter,
          sourceId: attempt.id,
        },
        tx,
      );

      return updatedAttempt;
    });
  }

  /**
   * Finaliza uma ExecutionAttempt como concluída com resultado,
   * dentro de uma transação atômica.
   *
   * - Encontra a Attempt em `Executing` da tarefa.
   * - Valida isolamento: apenas o dono do projeto pode finalizar.
   * - Marca a Attempt como `CompletedWithResult` com `finishedAt = now()`.
   * - Cria o `ExecutionResult` vinculado com `diff`, `filesChanged` e `summary`.
   * - O resultado fica disponível para Revisão antes de qualquer Aprovação (CA5).
   */
  async finalizarAttemptComoSucessoComResultado(
    taskId: string,
    resultData: {
      diff: string;
      filesChanged: number;
      summary: string;
    },
    developerId: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const attempt = await this.findExecutingAttemptByTaskId(taskId, tx);
      if (!attempt) {
        throw new Error(
          'Nenhuma tentativa de execução em andamento encontrada para esta tarefa.',
        );
      }

      this.validateProjectOwnership(attempt, developerId);

      // Marca a tentativa como concluída com resultado.
      const updatedAttempt = await tx.executionAttempt.update({
        where: { id: attempt.id },
        data: {
          status: ExecutionAttemptStatus.CompletedWithResult,
          finishedAt: new Date(),
        },
      });

      // Cria o Resultado de execução vinculado à tentativa.
      await tx.executionResult.create({
        data: {
          executionAttemptId: attempt.id,
          diff: resultData.diff,
          filesChanged: resultData.filesChanged,
          summary: resultData.summary,
        },
      });

      return updatedAttempt;
    });
  }

  /**
   * Busca um `ExecutionResult` vinculado a uma `ExecutionAttempt` da Tarefa.
   * Retorna o objeto encontrado ou `null` quando não existe nenhum resultado
   * vinculado à tarefa. Usado para validar a regra de negócio da regeneração
   * (CA3): só é possível regenerar quando há um Resultado de execução rejeitado.
   * Service não acessa Prisma diretamente; esta consulta fica no repository.
   */
  async findExecutionResultByTaskId(taskId: string) {
    return this.prisma.executionResult.findFirst({
      where: {
        executionAttempt: {
          taskId,
        },
        decision: 'Rejected',
      },
    });
  }

  /**
   * Aprova o Resultado de execução de uma Tarefa,
   * dentro de uma transação atômica.
   *
   * - Encontra o `ExecutionResult` vinculado à Tarefa (resultado já produzido
   *   pelo fluxo de execução/revisão; não existe modelo `Review` separado no
   *   schema, então a existência do resultado é a evidência de que a Revisão
   *   foi concluída — cf. architecture.md glossário, `ExecutionResult`).
   * - Valida isolamento: apenas o dono do projeto da demanda da tarefa pode
   *   aprovar o resultado.
   * - Atualiza `ExecutionResult.decision = 'Approved'` e `decidedAt = now()`.
   * - Atualiza `Task.status = 'Approved'` (Tarefa considerada concluída para
   *   fins do Plano de Tarefas — CA1).
   */
  async aprovarResultado(taskId: string, developerId: string) {
    return this.prisma.$transaction(async (tx) => {
      const resultado = await tx.executionResult.findFirst({
        where: {
          executionAttempt: { taskId },
        },
        include: {
          executionAttempt: {
            include: {
              task: {
                include: {
                  demand: {
                    include: {
                      project: { select: { id: true, developerId: true } },
                    },
                  },
                },
              },
            },
          },
        },
      });

      if (!resultado) {
        throw new Error(
          'Resultado de execução não encontrado para esta tarefa.',
        );
      }

      const task = resultado.executionAttempt.task;

      // Isolamento: apenas o dono do projeto pode aprovar o resultado.
      if (
        !task.demand ||
        !task.demand.project ||
        task.demand.project.developerId !== developerId
      ) {
        throw new Error(
          'Você não tem permissão para aprovar o resultado desta tarefa.',
        );
      }

      // Registra a decisão de aprovação no resultado.
      await tx.executionResult.update({
        where: { id: resultado.id },
        data: {
          decision: ExecutionResultDecision.Approved,
          decidedAt: new Date(),
        },
      });

      // Marca a Tarefa como concluída para fins do Plano de Tarefas (CA1).
      const updatedTask = await tx.task.update({
        where: { id: taskId },
        data: { status: 'Approved' },
      });

      // CA2: a Tarefa aprovada era dependência de outras Tarefas. Libera
      // (marca como `Eligible`) as Tarefas dependentes que não possuam mais
      // nenhuma dependência pendente (status diferente de 'Approved').
      const dependentes = await tx.taskDependency.findMany({
        where: { dependsOnTaskId: taskId },
        include: {
          task: {
            include: {
              dependencies: {
                include: {
                  dependsOnTask: { select: { id: true, status: true } },
                },
              },
            },
          },
        },
      });

      for (const dep of dependentes) {
        const tarefa = dep.task;
        const temDependenciaPendente = tarefa.dependencies.some(
          (d) => d.dependsOnTask.status !== 'Approved',
        );
        if (!temDependenciaPendente && tarefa.status !== 'Eligible') {
          await tx.task.update({
            where: { id: tarefa.id },
            data: { status: 'Eligible' },
          });
        }
      }

      return updatedTask;
    });
  }

  /**
   * Rejeita o Resultado de execução de uma Tarefa,
   * dentro de uma transação atômica.
   *
   * - Encontra o `ExecutionResult` vinculado à Tarefa (resultado já produzido
   *   pelo fluxo de execução/revisão; não existe modelo `Review` separado no
   *   schema, então a existência do resultado é a evidência de que a Revisão
   *   foi concluída — cf. architecture.md glossário, `ExecutionResult`).
   * - Valida isolamento: apenas o dono do projeto da demanda da tarefa pode
   *   rejeitar o resultado.
   * - Atualiza `ExecutionResult.decision = 'Rejected'`,
   *   `ExecutionResult.decisionReason = motivo` e
   *   `ExecutionResult.decidedAt = now()` (motivo obrigatório — RN05).
   * - Atualiza `Task.status = 'Rejected'` (Tarefa fica apta a receber uma
   *   nova Tentativa de execução por Regeneração — CA3).
   */
  async rejeitarResultado(
    taskId: string,
    developerId: string,
    motivo: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const resultado = await tx.executionResult.findFirst({
        where: {
          executionAttempt: { taskId },
        },
        include: {
          executionAttempt: {
            include: {
              task: {
                include: {
                  demand: {
                    include: {
                      project: { select: { id: true, developerId: true } },
                    },
                  },
                },
              },
            },
          },
        },
      });

      if (!resultado) {
        throw new Error(
          'Resultado de execução não encontrado para esta tarefa.',
        );
      }

      const task = resultado.executionAttempt.task;

      // Isolamento: apenas o dono do projeto pode rejeitar o resultado.
      if (
        !task.demand ||
        !task.demand.project ||
        task.demand.project.developerId !== developerId
      ) {
        throw new Error(
          'Você não tem permissão para rejeitar o resultado desta tarefa.',
        );
      }

      // Registra a decisão de rejeição no resultado (motivo obrigatório — RN05).
      await tx.executionResult.update({
        where: { id: resultado.id },
        data: {
          decision: ExecutionResultDecision.Rejected,
          decisionReason: motivo,
          decidedAt: new Date(),
        },
      });

      // Marca a Tarefa como Rejected (terminal — CA3).
      const updatedTask = await tx.task.update({
        where: { id: taskId },
        data: { status: 'Rejected' },
      });

      return updatedTask;
    });
  }
}
