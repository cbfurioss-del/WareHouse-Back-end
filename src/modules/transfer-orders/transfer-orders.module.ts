import { Module } from '@nestjs/common';
import { TransferOrdersService } from './transfer-orders.service';
import { TransferOrdersController } from './transfer-orders.controller';

@Module({
  controllers: [TransferOrdersController],
  providers: [TransferOrdersService],
})
export class TransferOrdersModule {}
