import {
  Controller,
  Get,
  Param,
  Post,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../modules/auth/jwt-auth.guard.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { DemandsService } from './demands.service.js';
import { CreateDemandDto } from './dto/create-demand.dto.js';
import { GeneratePlanResponseDto } from './dto/task-plan.dto.js';

@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('demands')
export class DemandsController {
  constructor(private readonly demandsService: DemandsService) {}

  @Post()
  async create(
    @Body() createDemandDto: CreateDemandDto,
    @CurrentUser() userId: string,
  ) {
    const developerId = userId;
    return this.demandsService.create(createDemandDto, developerId);
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.demandsService.findDemandById(id);
  }

  @Post(':id/plans')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Gera o Plano de Tarefas de uma Demanda' })
  @ApiResponse({
    status: 201,
    description: 'Plano de tarefas gerado com sucesso.',
    type: GeneratePlanResponseDto,
  })
  async generatePlan(
    @Param('id') id: string,
    @CurrentUser() userId: string,
  ): Promise<GeneratePlanResponseDto> {
    const developerId = userId;
    return this.demandsService.generatePlan(id, developerId);
  }
}
