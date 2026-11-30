import {
  Controller,
  Post,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../modules/auth/jwt-auth.guard.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { CreditsService } from './credits.service.js';
import { CreateCreditOrderDto } from './dto/create-credit-order.dto.js';
import { CreditOrderResponseDto } from './dto/credit-order.response.dto.js';

@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('credit-orders')
export class CreditsController {
  constructor(private readonly creditsService: CreditsService) {}

  @Post()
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
}
