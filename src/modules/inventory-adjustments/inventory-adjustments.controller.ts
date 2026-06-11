import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { InventoryAdjustmentsService } from './inventory-adjustments.service';
import { CreateInventoryAdjustmentDto } from './dto/create-inventory-adjustment.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PaginationDto } from '../../common/dto/pagination.dto';

@ApiTags('Inventory Adjustments')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('inventory-adjustments')
export class InventoryAdjustmentsController {
  constructor(private readonly service: InventoryAdjustmentsService) {}

  @ApiOperation({ summary: 'Get all adjustments (ADMIN, WAREHOUSE_MANAGER)' })
  @Roles('ADMIN', 'WAREHOUSE_MANAGER')
  @Get()
  findAll(@Query() pagination: PaginationDto) {
    return this.service.findAll(pagination);
  }

  @ApiOperation({ summary: 'Get adjustment by ID' })
  @Roles('ADMIN', 'WAREHOUSE_MANAGER')
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @ApiOperation({ summary: 'Create an inventory adjustment (updates inventory + writes ledger)' })
  @Roles('ADMIN', 'WAREHOUSE_MANAGER')
  @Post()
  create(@Body() dto: CreateInventoryAdjustmentDto, @CurrentUser('id') userId: string) {
    return this.service.create(dto, userId);
  }
}
