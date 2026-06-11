import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { TransferOrdersService } from './transfer-orders.service';
import { CreateTransferOrderDto } from './dto/create-transfer-order.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PaginationDto } from '../../common/dto/pagination.dto';

@ApiTags('Transfer Orders')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('transfer-orders')
export class TransferOrdersController {
  constructor(private readonly service: TransferOrdersService) {}

  @ApiOperation({ summary: 'Get all transfer orders' })
  @Get()
  findAll(@Query() pagination: PaginationDto) {
    return this.service.findAll(pagination);
  }

  @ApiOperation({ summary: 'Get transfer order by ID' })
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @ApiOperation({ summary: 'Create transfer order (DRAFT)' })
  @Post()
  create(@Body() dto: CreateTransferOrderDto, @CurrentUser('id') userId: string) {
    return this.service.create(dto, userId);
  }

  @ApiOperation({ summary: 'Submit for approval (DRAFT → PENDING)' })
  @Patch(':id/submit')
  submit(@Param('id') id: string) {
    return this.service.submit(id);
  }

  @ApiOperation({ summary: 'Approve transfer — moves stock between warehouses (ADMIN, WAREHOUSE_MANAGER)' })
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'WAREHOUSE_MANAGER')
  @Patch(':id/approve')
  approve(@Param('id') id: string, @CurrentUser('id') userId: string) {
    return this.service.approve(id, userId);
  }

  @ApiOperation({ summary: 'Reject transfer (ADMIN, WAREHOUSE_MANAGER)' })
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'WAREHOUSE_MANAGER')
  @Patch(':id/reject')
  reject(@Param('id') id: string, @CurrentUser('id') userId: string) {
    return this.service.reject(id, userId);
  }
}
