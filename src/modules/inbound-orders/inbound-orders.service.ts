import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateInboundOrderDto } from './dto/create-inbound-order.dto';
import { ReceiveInboundOrderDto } from './dto/receive-inbound-order.dto';
import { PaginationDto, paginate } from '../../common/dto/pagination.dto';

const ORDER_INCLUDE = {
  warehouse: true,
  supplier: true,
  creator: { select: { id: true, fullName: true, email: true } },
  approver: { select: { id: true, fullName: true, email: true } },
  items: { include: { product: true } },
};

@Injectable()
export class InboundOrdersService {
  constructor(private readonly prisma: PrismaService) {}

  private generateOrderNumber(): string {
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `GR-${date}-${rand}`;
  }

  async findAll(pagination: PaginationDto) {
    const { skip, limit, page } = pagination;
    const [data, total] = await Promise.all([
      this.prisma.inboundOrder.findMany({
        skip, take: limit, include: ORDER_INCLUDE, orderBy: { createdAt: 'desc' },
      }),
      this.prisma.inboundOrder.count(),
    ]);
    return paginate(data, total, page, limit);
  }

  async findOne(id: string) {
    const order = await this.prisma.inboundOrder.findUnique({
      where: { id }, include: ORDER_INCLUDE,
    });
    if (!order) throw new NotFoundException(`Inbound order ${id} not found`);
    return order;
  }

  async create(dto: CreateInboundOrderDto, userId: string) {
    return this.prisma.inboundOrder.create({
      data: {
        orderNumber: this.generateOrderNumber(),
        warehouseId: dto.warehouseId,
        supplierId: dto.supplierId,
        createdBy: userId,
        note: dto.note,
        items: {
          create: dto.items.map((i) => ({
            productId: i.productId,
            quantity: i.quantity,
          })),
        },
      },
      include: ORDER_INCLUDE,
    });
  }

  async approve(id: string, userId: string) {
    const order = await this.findOne(id);
    if (order.status !== 'PENDING') {
      throw new BadRequestException('Only PENDING orders can be approved');
    }
    return this.prisma.inboundOrder.update({
      where: { id },
      data: { status: 'APPROVED', approvedBy: userId, approvedAt: new Date() },
      include: ORDER_INCLUDE,
    });
  }

  async reject(id: string, userId: string) {
    const order = await this.findOne(id);
    if (order.status !== 'PENDING') {
      throw new BadRequestException('Only PENDING orders can be rejected');
    }
    return this.prisma.inboundOrder.update({
      where: { id },
      data: { status: 'REJECTED', approvedBy: userId, approvedAt: new Date() },
      include: ORDER_INCLUDE,
    });
  }

  async submit(id: string) {
    const order = await this.findOne(id);
    if (order.status !== 'DRAFT') {
      throw new BadRequestException('Only DRAFT orders can be submitted');
    }
    return this.prisma.inboundOrder.update({
      where: { id },
      data: { status: 'PENDING' },
      include: ORDER_INCLUDE,
    });
  }

  /**
   * Receive goods: update receivedQuantity on each item,
   * increase inventory, and write an InventoryTransaction ledger entry.
   */
  async receive(id: string, dto: ReceiveInboundOrderDto, userId: string) {
    const order = await this.findOne(id);
    if (order.status !== 'APPROVED') {
      throw new BadRequestException('Only APPROVED orders can be received');
    }

    await this.prisma.$transaction(async (tx) => {
      for (const recv of dto.items) {
        const item = await tx.inboundOrderItem.findUnique({
          where: { id: recv.itemId },
        });
        if (!item || item.inboundOrderId !== id) {
          throw new NotFoundException(`Item ${recv.itemId} not found in this order`);
        }

        // Update receivedQuantity on the item
        await tx.inboundOrderItem.update({
          where: { id: recv.itemId },
          data: { receivedQuantity: { increment: recv.receivedQuantity } },
        });

        // Upsert inventory record
        const existing = await tx.inventory.findUnique({
          where: {
            warehouseId_productId: {
              warehouseId: order.warehouseId,
              productId: item.productId,
            },
          },
        });

        const qtyBefore = existing?.quantity ?? 0;
        const qtyAfter = qtyBefore + recv.receivedQuantity;

        await tx.inventory.upsert({
          where: {
            warehouseId_productId: {
              warehouseId: order.warehouseId,
              productId: item.productId,
            },
          },
          update: {
            quantity: { increment: recv.receivedQuantity },
            availableQuantity: { increment: recv.receivedQuantity },
          },
          create: {
            warehouseId: order.warehouseId,
            productId: item.productId,
            quantity: recv.receivedQuantity,
            availableQuantity: recv.receivedQuantity,
          },
        });

        // Ledger entry
        await tx.inventoryTransaction.create({
          data: {
            warehouseId: order.warehouseId,
            productId: item.productId,
            transactionType: 'INBOUND',
            referenceId: id,
            referenceType: 'INBOUND_ORDER',
            quantityBefore: qtyBefore,
            quantityChange: recv.receivedQuantity,
            quantityAfter: qtyAfter,
            createdBy: userId,
          },
        });
      }
    });

    return this.findOne(id);
  }
}
