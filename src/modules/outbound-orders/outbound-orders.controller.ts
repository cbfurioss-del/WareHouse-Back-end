import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { OutboundOrdersService } from './outbound-orders.service';
import { CreateOutboundOrderDto } from './dto/create-outbound-order.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PaginationDto } from '../../common/dto/pagination.dto';

@ApiTags('Outbound Orders')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('outbound-orders')
export class OutboundOrdersController {
  constructor(private readonly service: OutboundOrdersService) {}

  @ApiOperation({ summary: 'Get all outbound orders' })
  @Get()
  findAll(@Query() pagination: PaginationDto) {
    return this.service.findAll(pagination);
  }

  @ApiOperation({ summary: 'Get outbound order by ID' })
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @ApiOperation({ summary: 'Create outbound order (DRAFT)' })
  @Post()
  create(@Body() dto: CreateOutboundOrderDto, @CurrentUser('id') userId: string) {
    return this.service.create(dto, userId);
  }

  @ApiOperation({ summary: 'Submit order for approval (DRAFT → PENDING)' })
  @Patch(':id/submit')
  submit(@Param('id') id: string) {
    return this.service.submit(id);
  }

  @ApiOperation({ summary: 'Approve order — deducts inventory (ADMIN, WAREHOUSE_MANAGER)' })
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
}
