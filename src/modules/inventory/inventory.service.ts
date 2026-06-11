import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PaginationDto, paginate } from '../../common/dto/pagination.dto';

@Injectable()
export class InventoryService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(pagination: PaginationDto, warehouseId?: string) {
    const { skip, limit, page } = pagination;
    const where = warehouseId ? { warehouseId } : {};

    const [data, total] = await Promise.all([
      this.prisma.inventory.findMany({
        where,
        skip,
        take: limit,
        include: { product: { include: { category: true } }, warehouse: true },
        orderBy: { lastUpdatedAt: 'desc' },
      }),
      this.prisma.inventory.count({ where }),
    ]);
    return paginate(data, total, page, limit);
  }

  async findByWarehouseAndProduct(warehouseId: string, productId: string) {
    const inv = await this.prisma.inventory.findUnique({
      where: { warehouseId_productId: { warehouseId, productId } },
      include: { product: true, warehouse: true },
    });
    if (!inv) throw new NotFoundException('Inventory record not found');
    return inv;
  }

  async getLowStock(threshold: number = 10) {
    return this.prisma.inventory.findMany({
      where: { availableQuantity: { lte: threshold } },
      include: { product: true, warehouse: true },
      orderBy: { availableQuantity: 'asc' },
    });
  }
}
