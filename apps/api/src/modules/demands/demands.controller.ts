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
import {
  GeneratePlanResponseDto,
  TaskPlanResponseDto,
} from './dto/task-plan.dto.js';
import { GerarPrResponseDto } from './dto/gerar-pr.dto.js';
import { DemandResponseDto } from './dto/demand-response.dto.js';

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
  @ApiOperation({ summary: 'Consulta uma Demanda pelo identificador' })
  @ApiResponse({
    status: 200,
    description: 'Demanda encontrada, incluindo a referência do PR final.',
    type: DemandResponseDto,
  })
  async findOne(@Param('id') id: string): Promise<DemandResponseDto> {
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

  @Get(':id/plans')
  @ApiOperation({ summary: 'Lista os Planos de Tarefas de uma Demanda' })
  @ApiResponse({
    status: 200,
    description: 'Lista de planos de tarefas da demanda (incluindo rejeitados).',
    type: [TaskPlanResponseDto],
  })
  async getPlansByDemand(
    @Param('id') id: string,
    @CurrentUser() userId: string,
  ): Promise<TaskPlanResponseDto[]> {
    const developerId = userId;
    return this.demandsService.getPlansByDemand(id, developerId);
  }

  @Post(':id/gerar-pr')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Gera o Pull Request final de uma Demanda' })
  @ApiResponse({
    status: 201,
    description: 'Pull Request criado com sucesso.',
    type: GerarPrResponseDto,
  })
  async gerarPullRequestFinal(
    @Param('id') id: string,
    @CurrentUser() userId: string,
  ): Promise<GerarPrResponseDto> {
    const developerId = userId;
    return this.demandsService.gerarPullRequestFinal(id, developerId);
  }
}
