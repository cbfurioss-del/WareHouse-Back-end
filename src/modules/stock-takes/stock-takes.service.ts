import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CountStockTakeDto, CreateStockTakeDto } from './dto/create-stock-take.dto';
import { PaginationDto, paginate } from '../../common/dto/pagination.dto';

const ST_INCLUDE = {
  warehouse: true,
  creator: { select: { id: true, fullName: true, email: true } },
  items: { include: { product: true } },
};

@Injectable()
export class StockTakesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(pagination: PaginationDto) {
    const { skip, limit, page } = pagination;
    const [data, total] = await Promise.all([
      this.prisma.stockTake.findMany({ skip, take: limit, include: ST_INCLUDE, orderBy: { createdAt: 'desc' } }),
      this.prisma.stockTake.count(),
    ]);
    return paginate(data, total, page, limit);
  }

  async findOne(id: string) {
    const st = await this.prisma.stockTake.findUnique({ where: { id }, include: ST_INCLUDE });
    if (!st) throw new NotFoundException(`Stock take ${id} not found`);
    return st;
  }

  async create(dto: CreateStockTakeDto, userId: string) {
    return this.prisma.stockTake.create({
      data: {
        warehouseId: dto.warehouseId,
        createdBy: userId,
        items: {
          create: dto.items.map((i) => ({
            productId: i.productId,
            systemQuantity: i.systemQuantity,
          })),
        },
      },
      include: ST_INCLUDE,
    });
  }

  async start(id: string) {
    const st = await this.findOne(id);
    if (st.status !== 'DRAFT') throw new BadRequestException('Only DRAFT stock takes can be started');
    return this.prisma.stockTake.update({ where: { id }, data: { status: 'IN_PROGRESS' }, include: ST_INCLUDE });
  }

  async count(id: string, dto: CountStockTakeDto) {
    const st = await this.findOne(id);
    if (st.status !== 'IN_PROGRESS') throw new BadRequestException('Stock take must be IN_PROGRESS to record counts');

    await this.prisma.$transaction(
      dto.items.map((c) =>
        this.prisma.stockTakeItem.update({
          where: { id: c.itemId },
          data: {
            countedQuantity: c.countedQuantity,
            differenceQuantity: { set: c.countedQuantity - (st.items.find((i) => i.id === c.itemId)?.systemQuantity ?? 0) },
          },
        }),
      ),
    );

    return this.findOne(id);
  }

  async complete(id: string) {
    const st = await this.findOne(id);
    if (st.status !== 'IN_PROGRESS') throw new BadRequestException('Stock take must be IN_PROGRESS to complete');
    return this.prisma.stockTake.update({
      where: { id },
      data: { status: 'COMPLETED', completedAt: new Date() },
      include: ST_INCLUDE,
    });
  }
}
