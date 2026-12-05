import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { ExecutionsRepository } from './executions.repository.js';
import { TaskPlanStatus } from '../../generated/prisma/client.js';
import { CUSTO_EXECUCAO } from './execution-credit.constant.js';
import { FinalizarSucessoDto } from './dto/finalizar-sucesso.dto.js';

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
    return this.executionsRepository.iniciarExecucaoComDebito(
      taskId,
      developerId,
      balance.amount,
    );
  }

  /**
   * Finaliza uma ExecutionAttempt como falha com reembolso de crédito.
   * Delega toda a orquestração transacional ao repository (Service não acessa Prisma).
   * Converte erros de domínio do repository para exceções HTTP (Separação de camadas ID6).
   */
  async finalizarComoFalha(
    taskId: string,
    failureReason: string,
    developerId: string,
  ) {
    try {
      return await this.executionsRepository.finalizarAttemptComoFalhaComReembolso(
        taskId,
        failureReason,
        developerId,
      );
    } catch (error) {
      const message = (error as Error).message;
      if (message.includes('não encontrada')) {
        throw new NotFoundException(message);
      }
      if (message.includes('permissão')) {
        throw new ForbiddenException(message);
      }
      throw error;
    }
  }

  /**
   * Finaliza uma ExecutionAttempt como sucesso, anexando o Resultado de execução.
   * Delega toda a orquestração transacional ao repository (Service não acessa Prisma).
   * Converte erros de domínio do repository para exceções HTTP (Separação de camadas ID6).
   */
  async finalizarComoSucesso(
    taskId: string,
    resultData: FinalizarSucessoDto,
    developerId: string,
  ) {
    try {
      return await this.executionsRepository.finalizarAttemptComoSucessoComResultado(
        taskId,
        resultData,
        developerId,
      );
    } catch (error) {
      const message = (error as Error).message;
      if (message.includes('não encontrada')) {
        throw new NotFoundException(message);
      }
      if (message.includes('permissão')) {
        throw new ForbiddenException(message);
      }
      throw error;
    }
  }

  /**
   * Regenera uma Tarefa após rejeição do Resultado de execução.
   * Valida plano aprovado, dependências atendidas, saldo suficiente e isolamento,
   * depois delega a criação da nova tentativa ao repository (transação atômica).
   * Service não acessa Prisma diretamente (Separação de camadas ID6).
   */
  async regenerarComoSucesso(taskId: string, developerId: string) {
    // 1. A Tarefa deve existir (com plano, dependências e demanda/projeto).
    const task =
      await this.executionsRepository.findTaskByIdWithPlanAndDependencies(
        taskId,
      );
    if (!task) {
      throw new NotFoundException('Tarefa não encontrada.');
    }

    // 2. Isolamento: só o dono da Tarefa pode regenerar.
    if (
      !task.demand ||
      !task.demand.project ||
      task.demand.project.developerId !== developerId
    ) {
      throw new ForbiddenException(
        'Você não tem permissão para regenerar esta tarefa.',
      );
    }

    // 3. O Plano de Tarefas deve estar aprovado.
    if (task.plan.status !== TaskPlanStatus.Approved) {
      throw new BadRequestException(
        'O plano de tarefas não está aprovado. A regeneração só é permitida para planos aprovados.',
      );
    }

    // 4. Todas as dependências da Tarefa devem estar atendidas ('Approved').
    const dependenciasPendentes = task.dependencies.filter(
      (dep) => dep.dependsOnTask.status !== 'Approved',
    );
    if (dependenciasPendentes.length > 0) {
      throw new BadRequestException(
        `Regeneração impedida: dependências não atendidas - ${dependenciasPendentes
          .map((dep) => dep.dependsOnTask.title)
          .join(', ')}`,
      );
    }

    // 5. Saldo suficiente (≥ 1 crédito).
    const balance =
      await this.executionsRepository.findCreditBalanceByDeveloper(developerId);
    if (!balance || balance.amount < CUSTO_EXECUCAO) {
      throw new BadRequestException(
        'Saldo insuficiente para iniciar a regeneração. São necessários 1 crédito.',
      );
    }

    // 6. Transação atômica: cria Attempt, debita saldo, registra movimento.
    return this.executionsRepository.iniciarExecucaoComDebito(
      taskId,
      developerId,
      balance.amount,
    );
  }
}
