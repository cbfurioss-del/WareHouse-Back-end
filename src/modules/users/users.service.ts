import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { PaginationDto, paginate } from '../../common/dto/pagination.dto';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  private omitPassword = (user: any) => {
    const { password, ...rest } = user;
    return rest;
  };

  async findAll(pagination: PaginationDto) {
    const { skip, limit, page } = pagination;
    const [users, total] = await Promise.all([
      this.prisma.user.findMany({
        skip,
        take: limit,
        include: { role: true },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.user.count(),
    ]);

    return paginate(users.map(this.omitPassword), total, page, limit);
  }

  async findOne(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: { role: true },
    });
    if (!user) throw new NotFoundException(`User ${id} not found`);
    return this.omitPassword(user);
  }

  async create(dto: CreateUserDto) {
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (existing) throw new ConflictException('Email already in use');

    const saltRounds = this.configService.get<number>('bcrypt.saltRounds') ?? 10;
    const hashed: string = await bcrypt.hash(dto.password, saltRounds);

    const user = await this.prisma.user.create({
      data: { ...dto, password: hashed },
      include: { role: true },
    });
    return this.omitPassword(user);
  }

  async update(id: string, dto: UpdateUserDto) {
    await this.findOne(id);

    if (dto.email) {
      const conflict = await this.prisma.user.findFirst({
        where: { email: dto.email, NOT: { id } },
      });
      if (conflict) throw new ConflictException('Email already in use');
    }

    const data: any = { ...dto };
    if (dto.password) {
      const saltRounds = this.configService.get<number>('bcrypt.saltRounds') ?? 10;
      data.password = (await bcrypt.hash(dto.password, saltRounds)) as string;
    }

    const user = await this.prisma.user.update({
      where: { id },
      data,
      include: { role: true },
    });
    return this.omitPassword(user);
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.user.delete({ where: { id } });
    return { message: 'User deleted successfully' };
  }
}
