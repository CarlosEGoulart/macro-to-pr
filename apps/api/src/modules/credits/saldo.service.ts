import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { SaldoRepository } from './saldo.repository.js';

/**
 * Serviço de consulta de Saldo (US13 — CA1/CA6).
 *
 * Regras desta tarefa:
 * - O saldo vem de CreditBalance.amount no banco.
 *   Somente o desenvolvedor autenticado (dono do CreditBalance) consulta seu saldo.
 *   O isolamento é feito pelo service ao filtrar por developerId do token.
 * - Quando não existe CreditBalance para o desenvolvedor autenticado, lança
 *   NotFoundException (404): acesso impedido (CA6).
 */
@Injectable()
export class SaldoService {
  constructor(private readonly saldoRepository: SaldoRepository) {}

  async getSaldo(developerId: string): Promise<{ saldo: number }> {
    const balance = await this.saldoRepository.findBalanceByDeveloperId(
      developerId,
    );

    if (!balance) {
      throw new NotFoundException(
        'Saldo não encontrado ou você não tem permissão para acessá-lo.',
      );
    }

    return {
      saldo: balance.amount,
    };
  }
}
