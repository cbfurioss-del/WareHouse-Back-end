import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateInventoryAdjustmentDto } from './dto/create-inventory-adjustment.dto';
import { PaginationDto, paginate } from '../../common/dto/pagination.dto';

@Injectable()
export class InventoryAdjustmentsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(pagination: PaginationDto) {
    const { skip, limit, page } = pagination;
    const [data, total] = await Promise.all([
      this.prisma.inventoryAdjustment.findMany({
        skip,
        take: limit,
        include: {
          warehouse: true,
          product: true,
          adjuster: { select: { id: true, fullName: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.inventoryAdjustment.count(),
    ]);
    return paginate(data, total, page, limit);
  }

  async findOne(id: string) {
    const adj = await this.prisma.inventoryAdjustment.findUnique({
      where: { id },
      include: { warehouse: true, product: true, adjuster: { select: { id: true, fullName: true } } },
    });
    if (!adj) throw new NotFoundException(`Adjustment ${id} not found`);
    return adj;
  }

  async create(dto: CreateInventoryAdjustmentDto, userId: string) {
    const { warehouseId, productId, adjustedQuantity, reason } = dto;

    // Get current inventory (or default 0)
    const inv = await this.prisma.inventory.findUnique({
      where: { warehouseId_productId: { warehouseId, productId } },
    });
    const previousQuantity = inv?.quantity ?? 0;
    const differenceQuantity = adjustedQuantity - previousQuantity;

    return this.prisma.$transaction(async (tx) => {
      // Upsert inventory to new quantity
      await tx.inventory.upsert({
        where: { warehouseId_productId: { warehouseId, productId } },
        update: {
          quantity: adjustedQuantity,
          availableQuantity: adjustedQuantity - (inv?.reservedQuantity ?? 0),
        },
        create: {
          warehouseId,
          productId,
          quantity: adjustedQuantity,
          availableQuantity: adjustedQuantity,
        },
      });

      // Immutable adjustment record
      const adjustment = await tx.inventoryAdjustment.create({
        data: {
          warehouseId,
          productId,
          previousQuantity,
          adjustedQuantity,
          differenceQuantity,
          reason,
          adjustedBy: userId,
        },
      });

      // Ledger entry
      await tx.inventoryTransaction.create({
        data: {
          warehouseId,
          productId,
          transactionType: 'ADJUSTMENT',
          referenceId: adjustment.id,
          referenceType: 'INVENTORY_ADJUSTMENT',
          quantityBefore: previousQuantity,
          quantityChange: differenceQuantity,
          quantityAfter: adjustedQuantity,
          createdBy: userId,
        },
      });

      return adjustment;
    });
  }
}
