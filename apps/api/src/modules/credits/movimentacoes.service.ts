import { Injectable } from '@nestjs/common';
import { MovimentacoesRepository } from './movimentacoes.repository.js';
import { MovimentacaoResponseDto } from './dto/movimentacoes.response.dto.js';

/**
 * Serviço de consulta do histórico de Movimentações de Créditos (US13 — CA2/CA3/CA4/CA5).
 *
 * Regras desta tarefa:
 * - O histórico vem de CreditMovement filtrado por developerId do token JWT,
 *   ordenado por createdAt decrescente.
 * - Somente o desenvolvedor autenticado (dono das movimentações) consulta seu histórico;
 *   o isolamento é feito pelo service/repositorio ao filtrar por developerId do token.
 * - Quando não há movimentações, a lista vem vazia [] (o saldo vem de CreditBalance, Tarefa 1).
 */
@Injectable()
export class MovimentacoesService {
  constructor(private readonly movimentacoesRepository: MovimentacoesRepository) {}

  async listarMovimentacoes(
    developerId: string,
  ): Promise<MovimentacaoResponseDto[]> {
    const movements =
      await this.movimentacoesRepository.findMovimentacoesByDeveloperId(
        developerId,
      );

    return movements.map((movement) => this.toDto(movement));
  }

  private toDto(movement: {
    id: string;
    type: string;
    amount: number;
    balanceAfter: number;
    source: string;
    sourceId: string;
    createdAt: Date;
  }): MovimentacaoResponseDto {
    return {
      id: movement.id,
      tipo: movement.type === 'Credit' ? 'entrada' : 'saída',
      quantidade: movement.amount,
      saldoApós: movement.balanceAfter,
      origem: this.mapearOrigem(movement.source),
      idDaOrigem: movement.sourceId,
      data: movement.createdAt.toISOString(),
    };
  }

  private mapearOrigem(source: string): string {
    switch (source) {
      case 'CreditOrder':
        return 'Pedido';
      case 'ExecutionAttempt':
        return 'Tentativa';
      case 'Refund':
        return 'Estorno';
      default:
        return source;
    }
  }
}
