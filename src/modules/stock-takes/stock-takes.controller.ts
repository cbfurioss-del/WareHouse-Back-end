import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { StockTakesService } from './stock-takes.service';
import { CountStockTakeDto, CreateStockTakeDto } from './dto/create-stock-take.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PaginationDto } from '../../common/dto/pagination.dto';

@ApiTags('Stock Takes')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('stock-takes')
export class StockTakesController {
  constructor(private readonly service: StockTakesService) {}

  @ApiOperation({ summary: 'Get all stock takes' })
  @Get()
  findAll(@Query() pagination: PaginationDto) {
    return this.service.findAll(pagination);
  }

  @ApiOperation({ summary: 'Get stock take by ID' })
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @ApiOperation({ summary: 'Create a stock take (DRAFT)' })
  @Post()
  create(@Body() dto: CreateStockTakeDto, @CurrentUser('id') userId: string) {
    return this.service.create(dto, userId);
  }

  @ApiOperation({ summary: 'Start stock take (DRAFT → IN_PROGRESS)' })
  @Patch(':id/start')
  start(@Param('id') id: string) {
    return this.service.start(id);
  }

  @ApiOperation({ summary: 'Submit counted quantities for items' })
  @Patch(':id/count')
  count(@Param('id') id: string, @Body() dto: CountStockTakeDto) {
    return this.service.count(id, dto);
  }

  @ApiOperation({ summary: 'Complete stock take (IN_PROGRESS → COMPLETED)' })
  @Patch(':id/complete')
  complete(@Param('id') id: string) {
    return this.service.complete(id);
  }
}
