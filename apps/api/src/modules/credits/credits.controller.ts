import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../modules/auth/jwt-auth.guard.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { CreditsService } from './credits.service.js';
import {
  CreateCreditOrderDto,
} from './dto/create-credit-order.dto.js';
import {
  CreditOrderResponseDto,
} from './dto/credit-order.response.dto.js';
import {
  CreditPackageResponseDto,
} from './dto/credit-package.response.dto.js';

@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class CreditsController {
  constructor(private readonly creditsService: CreditsService) {}

  @Post('credit-orders')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Cria um Pedido de créditos aguardando pagamento' })
  @ApiResponse({
    status: 201,
    description: 'Pedido de créditos criado com sucesso.',
    type: CreditOrderResponseDto,
  })
  async create(
    @Body() createCreditOrderDto: CreateCreditOrderDto,
    @CurrentUser() developerId: string,
  ): Promise<CreditOrderResponseDto> {
    return this.creditsService.createCreditOrder(
      developerId,
      createCreditOrderDto.packageId,
    );
  }

  @Get('credit-packages')
  @ApiOperation({
    summary: 'Lista os Pacotes de créditos ativos disponíveis para compra',
  })
  @ApiResponse({
    status: 200,
    description: 'Lista de Pacotes de créditos ativos.',
    type: [CreditPackageResponseDto],
  })
  async listCreditPackages(): Promise<CreditPackageResponseDto[]> {
    return this.creditsService.listCreditPackages();
  }

  @Get('credit-orders/:id')
  @ApiOperation({ summary: 'Busca um Pedido de créditos pelo ID' })
  @ApiResponse({
    status: 200,
    description: 'Pedido de créditos encontrado.',
    type: CreditOrderResponseDto,
  })
  async findOne(
    @Param('id') id: string,
    @CurrentUser() developerId: string,
  ): Promise<CreditOrderResponseDto> {
    return this.creditsService.getCreditOrder(id, developerId);
  }
}
