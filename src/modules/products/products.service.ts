import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { PaginationDto, paginate } from '../../common/dto/pagination.dto';

const PRODUCT_INCLUDE = {
  category: true,
  supplier: true,
};

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(pagination: PaginationDto) {
    const { skip, limit, page } = pagination;
    const [data, total] = await Promise.all([
      this.prisma.product.findMany({
        skip,
        take: limit,
        include: PRODUCT_INCLUDE,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.product.count(),
    ]);
    return paginate(data, total, page, limit);
  }

  async findOne(id: string) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: PRODUCT_INCLUDE,
    });
    if (!product) throw new NotFoundException(`Product ${id} not found`);
    return product;
  }

  async create(dto: CreateProductDto) {
    const [skuExists, barcodeExists] = await Promise.all([
      this.prisma.product.findUnique({ where: { sku: dto.sku } }),
      this.prisma.product.findUnique({ where: { barcode: dto.barcode } }),
    ]);
    if (skuExists) throw new ConflictException(`SKU "${dto.sku}" already exists`);
    if (barcodeExists) throw new ConflictException(`Barcode "${dto.barcode}" already exists`);

    return this.prisma.product.create({
      data: dto,
      include: PRODUCT_INCLUDE,
    });
  }

  async update(id: string, dto: UpdateProductDto) {
    await this.findOne(id);

    if (dto.sku) {
      const conflict = await this.prisma.product.findFirst({
        where: { sku: dto.sku, NOT: { id } },
      });
      if (conflict) throw new ConflictException(`SKU "${dto.sku}" already in use`);
    }

    if (dto.barcode) {
      const conflict = await this.prisma.product.findFirst({
        where: { barcode: dto.barcode, NOT: { id } },
      });
      if (conflict) throw new ConflictException(`Barcode "${dto.barcode}" already in use`);
    }

    return this.prisma.product.update({
      where: { id },
      data: dto,
      include: PRODUCT_INCLUDE,
    });
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.product.delete({ where: { id } });
    return { message: 'Product deleted successfully' };
  }
}
