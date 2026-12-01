import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { CreditsRepository } from './credits.repository.js';

@Injectable()
export class CreditsService {
  constructor(private readonly creditsRepository: CreditsRepository) {}

  async createCreditOrder(developerId: string, packageId: string) {
    // Validação básica: o Pacote de créditos deve existir.
    const creditPackage =
      await this.creditsRepository.findCreditPackageById(packageId);
    if (!creditPackage) {
      throw new NotFoundException('Pacote de créditos não encontrado.');
    }

    // CA2: pacote inativo impede a criação do pedido.
    if (!creditPackage.active) {
      throw new BadRequestException(
        'Pacote de créditos inativo. Escolha um pacote ativo.',
      );
    }

    // Regra de borda: um desenvolvedor não pode ter vários pedidos
    // "Aguardando pagamento" para o mesmo pacote.
    const existingOrder =
      await this.creditsRepository.findCreditOrderByDeveloperAndPackage(
        developerId,
        packageId,
      );
    if (existingOrder) {
      throw new BadRequestException(
        'Já existe um Pedido de créditos aguardando pagamento para este pacote.',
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

  async listCreditPackages() {
    return this.creditsRepository.findActiveCreditPackages();
  }

  async getCreditOrder(id: string, developerId: string) {
    // Isolamento de dados (CA4): só enxerga o pedido se ele pertencer ao
    // desenvolvedor autenticado. O filtro por developerId é feito no repositório,
    // então um pedido de outro desenvolvedor resulta em null.
    const creditOrder = await this.creditsRepository.findCreditOrderById(
      id,
      developerId,
    );
    if (!creditOrder) {
      throw new NotFoundException(
        'Pedido de créditos não encontrado ou você não tem permissão para acessá-lo.',
      );
    }
    return creditOrder;
  }
}
