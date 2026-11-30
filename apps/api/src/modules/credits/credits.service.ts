import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreditsRepository } from './credits.repository.js';

@Injectable()
export class CreditsService {
  constructor(private readonly creditsRepository: CreditsRepository) {}

  async createCreditOrder(developerId: string, packageId: string) {
    // Validação básica: o Pacote de créditos deve existir.
    // (Validação completa de CA2 — pacote inativo — fica para a Tarefa 3.)
    const creditPackage = await this.creditsRepository.findCreditPackageById(
      packageId,
    );
    if (!creditPackage) {
      throw new NotFoundException(
        'Pacote de créditos não encontrado.',
      );
    }

    // Cria o Pedido de créditos copiando creditsAmount e priceCents do pacote
    // (foto do preço no momento da criação), em status Aguardando pagamento.
    // O status usa o default do schema (AwaitingPayment).
    // Nenhum CreditMovement é criado: o saldo do desenvolvedor não é alterado.
    return this.creditsRepository.createCreditOrder({
      developerId,
      packageId,
      creditsAmount: creditPackage.creditsAmount,
      priceCents: creditPackage.priceCents,
    });
  }
}
