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
    const { balance } = await this.validarTarefaParaExecucao(taskId, developerId);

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
    const { balance } = await this.validarTarefaParaExecucao(taskId, developerId);

    // CA3: Só é possível regenerar quando há um Resultado de execução
    // rejeitado vinculado à Tarefa. Sem resultado rejeitado, impede a
    // regeneração e informa o motivo.
    const resultadoRejeitado =
      await this.executionsRepository.findExecutionResultByTaskId(taskId);
    if (!resultadoRejeitado) {
      throw new BadRequestException(
        'Regeneração impedida: não há resultado rejeitado para esta tarefa.',
      );
    }

    // Transação atômica: cria Attempt, debita saldo, registra movimento.
    return this.executionsRepository.iniciarExecucaoComDebito(
      taskId,
      developerId,
      balance.amount,
    );
  }

  /**
   * Aprova o Resultado de execução de uma Tarefa (US08 — CA1 e CA2).
   * Valida isolamento (dono da tarefa via Project.developerId) e existência
   * de ExecutionResult (resultado já produzido/revisado), depois delega a
   * atualização transacional ao repository.
   * O repository também libera as Tarefas dependentes que não possuam mais
   * dependências pendentes, marcando-as como `Eligible` (CA2).
   * Converte erros de domínio do repository para exceções HTTP (ID6).
   */
  async aprovarResultado(taskId: string, developerId: string) {
    try {
      return await this.executionsRepository.aprovarResultado(
        taskId,
        developerId,
      );
    } catch (error) {
      const message = (error as Error).message;
      if (message.includes('não encontrado')) {
        throw new NotFoundException(message);
      }
      if (message.includes('permissão')) {
        throw new ForbiddenException(message);
      }
      throw error;
    }
  }

  /**
   * Rejeita o Resultado de execução de uma Tarefa (US08 — CA3).
   * Valida isolamento (dono da tarefa via Project.developerId) e existência
   * de ExecutionResult (resultado já produzido/revisado; não existe modelo
   * `Review` separado no schema, então a existência do resultado é a
   * evidência de que a Revisão foi concluída), depois delega a atualização
   * transacional ao repository.
   *
   * O motivo é obrigatório (RN05) e é registrado em
   * `ExecutionResult.decisionReason`. A Tarefa passa a `Rejected` (terminal),
   * ficando apta a receber nova Tentativa por Regeneração.
   * Converte erros de domínio do repository para exceções HTTP (ID6).
   */
  async rejeitarResultado(
    taskId: string,
    developerId: string,
    motivo: string,
  ) {
    try {
      return await this.executionsRepository.rejeitarResultado(
        taskId,
        developerId,
        motivo,
      );
    } catch (error) {
      const message = (error as Error).message;
      if (message.includes('não encontrado')) {
        throw new NotFoundException(message);
      }
      if (message.includes('permissão')) {
        throw new ForbiddenException(message);
      }
      throw error;
    }
  }

  /**
   * Validações comuns para execução e regeneração de Tarefa:
   * - Tarefa existe (com plano, dependências e demanda/projeto).
   * - Isolamento: só o dono da Tarefa pode executar/regenerar.
   * - Plano de Tarefas aprovado.
   * - Todas as dependências atendidas ('Approved').
   * - Saldo suficiente (≥ 1 crédito).
   *
   * Retorna o saldo do desenvolvedor para uso na transação de débito.
   */
  private async validarTarefaParaExecucao(
    taskId: string,
    developerId: string,
  ) {
    // 1. A Tarefa deve existir (com plano, dependências e demanda/projeto).
    const task =
      await this.executionsRepository.findTaskByIdWithPlanAndDependencies(
        taskId,
      );
    if (!task) {
      throw new NotFoundException('Tarefa não encontrada.');
    }

    // 2. Isolamento: só o dono da Tarefa inicia a execução/regeneração.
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

    return { task, balance };
  }
}
