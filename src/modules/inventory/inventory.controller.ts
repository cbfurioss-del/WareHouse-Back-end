import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { InventoryService } from './inventory.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PaginationDto } from '../../common/dto/pagination.dto';

@ApiTags('Inventory')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('inventory')
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @ApiOperation({ summary: 'Get all inventory records (optional filter by warehouseId)' })
  @ApiQuery({ name: 'warehouseId', required: false })
  @Get()
  findAll(
    @Query() pagination: PaginationDto,
    @Query('warehouseId') warehouseId?: string,
  ) {
    return this.inventoryService.findAll(pagination, warehouseId);
  }

  @ApiOperation({ summary: 'Get inventory for a specific product in a warehouse' })
  @Get(':warehouseId/:productId')
  findOne(
    @Param('warehouseId') warehouseId: string,
    @Param('productId') productId: string,
  ) {
    return this.inventoryService.findByWarehouseAndProduct(warehouseId, productId);
  }

  @ApiOperation({ summary: 'Get low-stock items (availableQuantity <= threshold)' })
  @ApiQuery({ name: 'threshold', required: false, type: Number })
  @Get('alerts/low-stock')
  getLowStock(@Query('threshold') threshold?: string) {
    return this.inventoryService.getLowStock(threshold ? parseInt(threshold) : 10);
  }
}
