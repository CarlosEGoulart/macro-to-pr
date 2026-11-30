import { BadRequestException, NotFoundException } from '@nestjs/common';
import { CreditsService } from './credits.service.js';
import { CreditsRepository } from './credits.repository.js';

const mockFindCreditPackageById = vi.fn();
const mockCreateCreditOrder = vi.fn();

const mockCreditsRepository = {
  findCreditPackageById: mockFindCreditPackageById,
  createCreditOrder: mockCreateCreditOrder,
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
  });
});
