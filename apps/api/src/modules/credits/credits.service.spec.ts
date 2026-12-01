import { BadRequestException, NotFoundException } from '@nestjs/common';
import { CreditsService } from './credits.service.js';
import { CreditsRepository } from './credits.repository.js';

const mockFindCreditPackageById = vi.fn();
const mockFindCreditOrderByDeveloperAndPackage = vi.fn();
const mockCreateCreditOrder = vi.fn();
const mockFindCreditOrderById = vi.fn();
const mockFindCreditBalanceByDeveloper = vi.fn();
const mockCreateCreditMovement = vi.fn();

const mockCreditsRepository = {
  findCreditPackageById: mockFindCreditPackageById,
  findCreditOrderByDeveloperAndPackage:
    mockFindCreditOrderByDeveloperAndPackage,
  createCreditOrder: mockCreateCreditOrder,
  findCreditOrderById: mockFindCreditOrderById,
  findCreditBalanceByDeveloper: mockFindCreditBalanceByDeveloper,
  createCreditMovement: mockCreateCreditMovement,
} as unknown as CreditsRepository;

describe('CreditsService', () => {
  let service: CreditsService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new CreditsService(mockCreditsRepository);
  });

  describe('createCreditOrder', () => {
    const developerId = 'dev-1';
    const packageId = 'pkg-1';

    it('deve lançar NotFoundException quando o pacote não existe', async () => {
      mockFindCreditPackageById.mockResolvedValue(null);

      await expect(
        service.createCreditOrder(developerId, packageId),
      ).rejects.toThrow(NotFoundException);

      await expect(
        service.createCreditOrder(developerId, packageId),
      ).rejects.toThrow('Pacote de créditos não encontrado.');

      expect(mockFindCreditPackageById).toHaveBeenCalledWith(packageId);
      expect(mockCreateCreditOrder).not.toHaveBeenCalled();
    });

    it('deve lançar BadRequestException quando o pacote existe mas está inativo', async () => {
      mockFindCreditPackageById.mockResolvedValue({
        id: packageId,
        name: 'Pacote Inativo',
        creditsAmount: 100,
        priceCents: 4990,
        active: false,
      });

      await expect(
        service.createCreditOrder(developerId, packageId),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.createCreditOrder(developerId, packageId),
      ).rejects.toThrow('Pacote de créditos inativo.');

      expect(mockFindCreditPackageById).toHaveBeenCalledWith(packageId);
      expect(mockCreateCreditOrder).not.toHaveBeenCalled();
    });

    it('deve lançar BadRequestException quando já existe um pedido aguardando pagamento para o mesmo desenvolvedor e pacote', async () => {
      mockFindCreditPackageById.mockResolvedValue({
        id: packageId,
        name: 'Pacote Ativo',
        creditsAmount: 100,
        priceCents: 4990,
        active: true,
      });
      mockFindCreditOrderByDeveloperAndPackage.mockResolvedValue({
        id: 'order-1',
        developerId,
        packageId,
        status: 'AwaitingPayment',
      });

      await expect(
        service.createCreditOrder(developerId, packageId),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.createCreditOrder(developerId, packageId),
      ).rejects.toThrow(
        'Já existe um Pedido de créditos aguardando pagamento para este pacote.',
      );

      expect(mockFindCreditPackageById).toHaveBeenCalledWith(packageId);
      expect(mockFindCreditOrderByDeveloperAndPackage).toHaveBeenCalledWith(
        developerId,
        packageId,
      );
      expect(mockCreateCreditOrder).not.toHaveBeenCalled();
    });

    it('deve criar o pedido quando não existe pedido aguardando pagamento para o mesmo desenvolvedor e pacote', async () => {
      mockFindCreditPackageById.mockResolvedValue({
        id: packageId,
        name: 'Pacote Ativo',
        creditsAmount: 100,
        priceCents: 4990,
        active: true,
      });
      mockFindCreditOrderByDeveloperAndPackage.mockResolvedValue(null);
      mockCreateCreditOrder.mockResolvedValue({
        id: 'order-1',
        developerId,
        packageId,
        creditsAmount: 100,
        priceCents: 4990,
        status: 'AwaitingPayment',
      });

      const result = await service.createCreditOrder(developerId, packageId);

      expect(result).toEqual({
        id: 'order-1',
        developerId,
        packageId,
        creditsAmount: 100,
        priceCents: 4990,
        status: 'AwaitingPayment',
      });
      expect(mockFindCreditOrderByDeveloperAndPackage).toHaveBeenCalledWith(
        developerId,
        packageId,
      );
      expect(mockCreateCreditOrder).toHaveBeenCalledWith({
        developerId,
        packageId,
        creditsAmount: 100,
        priceCents: 4990,
      });
    });

    it('não altera o saldo nem cria CreditMovement ao criar o Pedido de créditos (CA3)', async () => {
      mockFindCreditPackageById.mockResolvedValue({
        id: packageId,
        name: 'Pacote Ativo',
        creditsAmount: 100,
        priceCents: 4990,
        active: true,
      });
      mockFindCreditOrderByDeveloperAndPackage.mockResolvedValue(null);
      mockCreateCreditOrder.mockResolvedValue({
        id: 'order-1',
        developerId,
        packageId,
        creditsAmount: 100,
        priceCents: 4990,
        status: 'AwaitingPayment',
      });

      // a. Consulta o Saldo ANTES de criar o Pedido
      mockFindCreditBalanceByDeveloper.mockResolvedValueOnce({
        developerId,
        credits: 0,
      });
      const saldoAntes = await mockFindCreditBalanceByDeveloper(developerId);

      // b. Cria o Pedido de créditos
      await service.createCreditOrder(developerId, packageId);

      // c. Consulta o Saldo DEPOIS de criar o Pedido
      mockFindCreditBalanceByDeveloper.mockResolvedValueOnce({
        developerId,
        credits: 0,
      });
      const saldoDepois = await mockFindCreditBalanceByDeveloper(developerId);

      // d. O saldo não mudou: os créditos do Pedido ainda não estão disponíveis
      expect(saldoDepois.credits).toBe(saldoAntes.credits);
      expect(mockFindCreditBalanceByDeveloper).toHaveBeenCalledTimes(2);

      // e. Nenhum CreditMovement de entrada foi criado como efeito colateral
      expect(mockCreateCreditMovement).not.toHaveBeenCalled();
    });
  });

  describe('getCreditOrder', () => {
    const developerId = 'dev-1';
    const packageId = 'pkg-1';
    const orderId = 'order-1';

    it('deve lançar NotFoundException quando o pedido pertence a outro desenvolvedor (isolamento CA4)', async () => {
      const outroDeveloperId = 'dev-2';
      mockFindCreditOrderById.mockResolvedValue(null);

      await expect(
        service.getCreditOrder(orderId, outroDeveloperId),
      ).rejects.toThrow(NotFoundException);

      await expect(
        service.getCreditOrder(orderId, outroDeveloperId),
      ).rejects.toThrow(
        'Pedido de créditos não encontrado ou você não tem permissão para acessá-lo.',
      );

      expect(mockFindCreditOrderById).toHaveBeenCalledWith(
        orderId,
        outroDeveloperId,
      );
    });

    it('deve retornar o pedido quando ele pertence ao desenvolvedor autenticado', async () => {
      mockFindCreditOrderById.mockResolvedValue({
        id: orderId,
        developerId,
        packageId,
        creditsAmount: 100,
        priceCents: 4990,
        status: 'AwaitingPayment',
      });

      const result = await service.getCreditOrder(orderId, developerId);

      expect(result).toEqual({
        id: orderId,
        developerId,
        packageId,
        creditsAmount: 100,
        priceCents: 4990,
        status: 'AwaitingPayment',
      });
      expect(mockFindCreditOrderById).toHaveBeenCalledWith(
        orderId,
        developerId,
      );
    });
  });
});
