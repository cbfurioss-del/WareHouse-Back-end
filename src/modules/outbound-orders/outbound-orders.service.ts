import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateOutboundOrderDto } from './dto/create-outbound-order.dto';
import { PaginationDto, paginate } from '../../common/dto/pagination.dto';

const ORDER_INCLUDE = {
  warehouse: true,
  creator: { select: { id: true, fullName: true, email: true } },
  approver: { select: { id: true, fullName: true, email: true } },
  items: { include: { product: true } },
};

@Injectable()
export class OutboundOrdersService {
  constructor(private readonly prisma: PrismaService) {}

  private generateOrderNumber(): string {
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `GI-${date}-${rand}`;
  }

  async findAll(pagination: PaginationDto) {
    const { skip, limit, page } = pagination;
    const [data, total] = await Promise.all([
      this.prisma.outboundOrder.findMany({ skip, take: limit, include: ORDER_INCLUDE, orderBy: { createdAt: 'desc' } }),
      this.prisma.outboundOrder.count(),
    ]);
    return paginate(data, total, page, limit);
  }

  async findOne(id: string) {
    const order = await this.prisma.outboundOrder.findUnique({ where: { id }, include: ORDER_INCLUDE });
    if (!order) throw new NotFoundException(`Outbound order ${id} not found`);
    return order;
  }

  async create(dto: CreateOutboundOrderDto, userId: string) {
    return this.prisma.outboundOrder.create({
      data: {
        orderNumber: this.generateOrderNumber(),
        warehouseId: dto.warehouseId,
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
    return this.prisma.outboundOrder.update({ where: { id }, data: { status: 'PENDING' }, include: ORDER_INCLUDE });
  }

  async approve(id: string, userId: string) {
    const order = await this.findOne(id);
    if (order.status !== 'PENDING') throw new BadRequestException('Only PENDING orders can be approved');

    // Validate & deduct inventory inside a transaction
    await this.prisma.$transaction(async (tx) => {
      for (const item of order.items) {
        const inv = await tx.inventory.findUnique({
          where: { warehouseId_productId: { warehouseId: order.warehouseId, productId: item.productId } },
        });
        if (!inv || inv.availableQuantity < item.quantity) {
          throw new BadRequestException(`Insufficient stock for product ${item.productId}`);
        }

        const qtyBefore = inv.quantity;
        const qtyAfter = qtyBefore - item.quantity;

        await tx.inventory.update({
          where: { warehouseId_productId: { warehouseId: order.warehouseId, productId: item.productId } },
          data: {
            quantity: { decrement: item.quantity },
            availableQuantity: { decrement: item.quantity },
          },
        });

        await tx.inventoryTransaction.create({
          data: {
            warehouseId: order.warehouseId,
            productId: item.productId,
            transactionType: 'OUTBOUND',
            referenceId: id,
            referenceType: 'OUTBOUND_ORDER',
            quantityBefore: qtyBefore,
            quantityChange: -item.quantity,
            quantityAfter: qtyAfter,
            createdBy: userId,
          },
        });
      }

      await tx.outboundOrder.update({
        where: { id },
        data: { status: 'APPROVED', approvedBy: userId, approvedAt: new Date() },
      });
    });

    return this.findOne(id);
  }

  async reject(id: string, userId: string) {
    const order = await this.findOne(id);
    if (order.status !== 'PENDING') throw new BadRequestException('Only PENDING orders can be rejected');
    return this.prisma.outboundOrder.update({
      where: { id },
      data: { status: 'REJECTED', approvedBy: userId, approvedAt: new Date() },
      include: ORDER_INCLUDE,
    });
  }
}
