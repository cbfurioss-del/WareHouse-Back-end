import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateTransferOrderDto } from './dto/create-transfer-order.dto';
import { PaginationDto, paginate } from '../../common/dto/pagination.dto';

const ORDER_INCLUDE = {
  sourceWarehouse: true,
  destinationWarehouse: true,
  creator: { select: { id: true, fullName: true, email: true } },
  approver: { select: { id: true, fullName: true, email: true } },
  items: { include: { product: true } },
};

@Injectable()
export class TransferOrdersService {
  constructor(private readonly prisma: PrismaService) {}

  private generateTransferNumber(): string {
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `TR-${date}-${rand}`;
  }

  async findAll(pagination: PaginationDto) {
    const { skip, limit, page } = pagination;
    const [data, total] = await Promise.all([
      this.prisma.transferOrder.findMany({ skip, take: limit, include: ORDER_INCLUDE, orderBy: { createdAt: 'desc' } }),
      this.prisma.transferOrder.count(),
    ]);
    return paginate(data, total, page, limit);
  }

  async findOne(id: string) {
    const order = await this.prisma.transferOrder.findUnique({ where: { id }, include: ORDER_INCLUDE });
    if (!order) throw new NotFoundException(`Transfer order ${id} not found`);
    return order;
  }

  async create(dto: CreateTransferOrderDto, userId: string) {
    if (dto.sourceWarehouseId === dto.destinationWarehouseId) {
      throw new BadRequestException('Source and destination warehouses must be different');
    }
    return this.prisma.transferOrder.create({
      data: {
        transferNumber: this.generateTransferNumber(),
        sourceWarehouseId: dto.sourceWarehouseId,
        destinationWarehouseId: dto.destinationWarehouseId,
        createdBy: userId,
        note: dto.note,
        items: { create: dto.items.map((i) => ({ productId: i.productId, quantity: i.quantity })) },
      },
      include: ORDER_INCLUDE,
    });
  }

  async submit(id: string) {
    const order = await this.findOne(id);
    if (order.status !== 'DRAFT') throw new BadRequestException('Only DRAFT orders can be submitted');
    return this.prisma.transferOrder.update({ where: { id }, data: { status: 'PENDING' }, include: ORDER_INCLUDE });
  }

  async approve(id: string, userId: string) {
    const order = await this.findOne(id);
    if (order.status !== 'PENDING') throw new BadRequestException('Only PENDING orders can be approved');

    await this.prisma.$transaction(async (tx) => {
      for (const item of order.items) {
        // Check source stock
        const srcInv = await tx.inventory.findUnique({
          where: { warehouseId_productId: { warehouseId: order.sourceWarehouseId, productId: item.productId } },
        });
        if (!srcInv || srcInv.availableQuantity < item.quantity) {
          throw new BadRequestException(`Insufficient stock in source warehouse for product ${item.productId}`);
        }

        const srcBefore = srcInv.quantity;
        const srcAfter = srcBefore - item.quantity;

        // Deduct from source
        await tx.inventory.update({
          where: { warehouseId_productId: { warehouseId: order.sourceWarehouseId, productId: item.productId } },
          data: { quantity: { decrement: item.quantity }, availableQuantity: { decrement: item.quantity } },
        });

        await tx.inventoryTransaction.create({
          data: {
            warehouseId: order.sourceWarehouseId,
            productId: item.productId,
            transactionType: 'TRANSFER_OUT',
            referenceId: id,
            referenceType: 'TRANSFER_ORDER',
            quantityBefore: srcBefore,
            quantityChange: -item.quantity,
            quantityAfter: srcAfter,
            createdBy: userId,
          },
        });

        // Add to destination
        const dstInv = await tx.inventory.findUnique({
          where: { warehouseId_productId: { warehouseId: order.destinationWarehouseId, productId: item.productId } },
        });
        const dstBefore = dstInv?.quantity ?? 0;
        const dstAfter = dstBefore + item.quantity;

        await tx.inventory.upsert({
          where: { warehouseId_productId: { warehouseId: order.destinationWarehouseId, productId: item.productId } },
          update: { quantity: { increment: item.quantity }, availableQuantity: { increment: item.quantity } },
          create: {
            warehouseId: order.destinationWarehouseId,
            productId: item.productId,
            quantity: item.quantity,
            availableQuantity: item.quantity,
          },
        });

        await tx.inventoryTransaction.create({
          data: {
            warehouseId: order.destinationWarehouseId,
            productId: item.productId,
            transactionType: 'TRANSFER_IN',
            referenceId: id,
            referenceType: 'TRANSFER_ORDER',
            quantityBefore: dstBefore,
            quantityChange: item.quantity,
            quantityAfter: dstAfter,
            createdBy: userId,
          },
        });
      }

      await tx.transferOrder.update({
        where: { id },
        data: { status: 'APPROVED', approvedBy: userId, approvedAt: new Date() },
      });
    });

    return this.findOne(id);
  }

  async reject(id: string, userId: string) {
    const order = await this.findOne(id);
    if (order.status !== 'PENDING') throw new BadRequestException('Only PENDING orders can be rejected');
    return this.prisma.transferOrder.update({
      where: { id },
      data: { status: 'REJECTED', approvedBy: userId, approvedAt: new Date() },
      include: ORDER_INCLUDE,
    });
  }
}
