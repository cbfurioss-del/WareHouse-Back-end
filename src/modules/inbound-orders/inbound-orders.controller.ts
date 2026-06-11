import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { InboundOrdersService } from './inbound-orders.service';
import { CreateInboundOrderDto } from './dto/create-inbound-order.dto';
import { ReceiveInboundOrderDto } from './dto/receive-inbound-order.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PaginationDto } from '../../common/dto/pagination.dto';

@ApiTags('Inbound Orders')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('inbound-orders')
export class InboundOrdersController {
  constructor(private readonly service: InboundOrdersService) {}

  @ApiOperation({ summary: 'Get all inbound orders' })
  @Get()
  findAll(@Query() pagination: PaginationDto) {
    return this.service.findAll(pagination);
  }

  @ApiOperation({ summary: 'Get inbound order by ID' })
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @ApiOperation({ summary: 'Create inbound order (DRAFT)' })
  @Post()
  create(@Body() dto: CreateInboundOrderDto, @CurrentUser('id') userId: string) {
    return this.service.create(dto, userId);
  }

  @ApiOperation({ summary: 'Submit order for approval (DRAFT → PENDING)' })
  @Patch(':id/submit')
  submit(@Param('id') id: string) {
    return this.service.submit(id);
  }

  @ApiOperation({ summary: 'Approve order (ADMIN, WAREHOUSE_MANAGER)' })
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'WAREHOUSE_MANAGER')
  @Patch(':id/approve')
  approve(@Param('id') id: string, @CurrentUser('id') userId: string) {
    return this.service.approve(id, userId);
  }

  @ApiOperation({ summary: 'Reject order (ADMIN, WAREHOUSE_MANAGER)' })
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'WAREHOUSE_MANAGER')
  @Patch(':id/reject')
  reject(@Param('id') id: string, @CurrentUser('id') userId: string) {
    return this.service.reject(id, userId);
  }

  @ApiOperation({ summary: 'Receive goods — updates inventory & ledger (APPROVED orders only)' })
  @Patch(':id/receive')
  receive(
    @Param('id') id: string,
    @Body() dto: ReceiveInboundOrderDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.service.receive(id, dto, userId);
  }
}
