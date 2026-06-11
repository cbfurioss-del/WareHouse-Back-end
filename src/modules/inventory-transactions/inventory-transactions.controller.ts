import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { TransactionType } from '@prisma/client';
import { InventoryTransactionsService } from './inventory-transactions.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PaginationDto } from '../../common/dto/pagination.dto';

@ApiTags('Inventory Transactions')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('inventory-transactions')
export class InventoryTransactionsController {
  constructor(private readonly service: InventoryTransactionsService) {}

  @ApiOperation({ summary: 'Get ledger — all inventory movements' })
  @ApiQuery({ name: 'warehouseId', required: false })
  @ApiQuery({ name: 'productId', required: false })
  @ApiQuery({ name: 'transactionType', required: false, enum: TransactionType })
  @Get()
  findAll(
    @Query() pagination: PaginationDto,
    @Query('warehouseId') warehouseId?: string,
    @Query('productId') productId?: string,
    @Query('transactionType') transactionType?: TransactionType,
  ) {
    return this.service.findAll(pagination, warehouseId, productId, transactionType);
  }
}
