import { Injectable, NotFoundException } from '@nestjs/common';
import { DevelopersRepository } from './developers.repository.js';
import { DeveloperListDto } from './dto/developer-list.dto.js';
import { DeveloperDto } from './dto/developer.dto.js';

/**
 * Serviço de listagem de Desenvolvedores.
 * Não acessa Prisma diretamente; usa o DevelopersRepository.
 */
@Injectable()
export class DevelopersService {
  constructor(private readonly developersRepository: DevelopersRepository) {}

  async listDevelopers(dto: DeveloperListDto): Promise<DeveloperDto[]> {
    const page = dto.page ?? 1;
    const limit = dto.limit ?? 10;
    const skip = (page - 1) * limit;

    const data = await this.developersRepository.findManyDevelopers(
      dto.q,
      skip,
      limit,
    );

    return data.map((dev) => this.toDto(dev));
  }

  async getDeveloperById(id: string): Promise<DeveloperDto> {
    const dev = await this.developersRepository.findDeveloperById(id);
    if (!dev) {
      throw new NotFoundException(`Desenvolvedor com id ${id} não encontrado.`);
    }
    return this.toDto(dev);
  }

  private toDto(dev: {
    id: string;
    email: string;
    name: string;
    role: string;
    createdAt: Date;
  }): DeveloperDto {
    return {
      id: dev.id,
      email: dev.email,
      name: dev.name,
      role: dev.role,
      createdAt: dev.createdAt.toISOString(),
    };
  }
}
