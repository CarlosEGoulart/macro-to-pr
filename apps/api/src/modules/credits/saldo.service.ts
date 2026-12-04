import { Injectable } from '@nestjs/common';
import { SaldoRepository } from './saldo.repository.js';

/**
 * Serviço de consulta de Saldo (US13 — CA1).
 *
 * Regras desta tarefa:
 * - O saldo vem de CreditBalance.amount no banco.
 *   Somente o desenvolvedor autenticado (dono do CreditBalance) consulta seu saldo.
 *   O isolamento é feito pelo service ao filtrar por developerId do token.
 * - Quando ainda não existe CreditBalance para o desenvolvedor, retorna saldo 0
 *   (saldo não negativo, sem movimentações ainda).
 */
@Injectable()
export class SaldoService {
  constructor(private readonly saldoRepository: SaldoRepository) {}

  async getSaldo(developerId: string): Promise<{ saldo: number }> {
    const balance = await this.saldoRepository.findBalanceByDeveloperId(
      developerId,
    );

    return {
      saldo: balance?.amount ?? 0,
    };
  }
}
