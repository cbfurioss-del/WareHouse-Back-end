import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { RoleName } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateRoleDto } from './dto/create-role.dto';

@Injectable()
export class RolesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.role.findMany({ include: { _count: { select: { users: true } } } });
  }

  async findOne(id: string) {
    const role = await this.prisma.role.findUnique({ where: { id } });
    if (!role) throw new NotFoundException(`Role ${id} not found`);
    return role;
  }

  async create(dto: CreateRoleDto) {
    const existing = await this.prisma.role.findUnique({ where: { name: dto.name } });
    if (existing) throw new ConflictException(`Role ${dto.name} already exists`);
    return this.prisma.role.create({ data: dto });
  }

  async seed() {
    const roles = ['ADMIN', 'WAREHOUSE_MANAGER', 'STAFF'] as const;
    const created: { id: string; name: RoleName }[] = [];
    for (const name of roles) {
      const role = await this.prisma.role.upsert({
        where: { name },
        update: {},
        create: { name },
      });
      created.push(role);
    }
    return { message: 'Roles seeded successfully', data: created };
  }
}
