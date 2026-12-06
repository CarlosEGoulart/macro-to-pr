import {
  Controller,
  Get,
  UseGuards,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiQuery } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../modules/auth/jwt-auth.guard.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { Role } from '../../generated/prisma/enums.js';
import { DevelopersService } from './developers.service.js';
import { DeveloperListDto } from './dto/developer-list.dto.js';
import { DeveloperDto } from './dto/developer.dto.js';

@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('developers')
export class DevelopersController {
  constructor(private readonly developersService: DevelopersService) {}

  @Get()
  @Roles(Role.Admin)
  @ApiOperation({ summary: 'Lista contas de Desenvolvedores (paginação e busca)' })
  @ApiResponse({
    status: 200,
    description: 'Lista de Desenvolvedores.',
    type: [DeveloperDto],
  })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  @ApiQuery({ name: 'q', required: false, type: String, example: 'dev@email.com' })
  async list(@Query() dto: DeveloperListDto): Promise<DeveloperDto[]> {
    return this.developersService.listDevelopers(dto);
  }
}
