import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import configuration from './config/configuration';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { RolesModule } from './modules/roles/roles.module';
import { WarehousesModule } from './modules/warehouses/warehouses.module';
import { CategoriesModule } from './modules/categories/categories.module';
import { SuppliersModule } from './modules/suppliers/suppliers.module';
import { ProductsModule } from './modules/products/products.module';
import { InventoryModule } from './modules/inventory/inventory.module';
import { InboundOrdersModule } from './modules/inbound-orders/inbound-orders.module';
import { OutboundOrdersModule } from './modules/outbound-orders/outbound-orders.module';
import { TransferOrdersModule } from './modules/transfer-orders/transfer-orders.module';
import { StockTakesModule } from './modules/stock-takes/stock-takes.module';
import { InventoryAdjustmentsModule } from './modules/inventory-adjustments/inventory-adjustments.module';
import { InventoryTransactionsModule } from './modules/inventory-transactions/inventory-transactions.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { AuditLogsModule } from './modules/audit-logs/audit-logs.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
    }),
    PrismaModule,
    AuthModule,
    UsersModule,
    RolesModule,
    WarehousesModule,
    CategoriesModule,
    SuppliersModule,
    ProductsModule,
    InventoryModule,
    InboundOrdersModule,
    OutboundOrdersModule,
    TransferOrdersModule,
    StockTakesModule,
    InventoryAdjustmentsModule,
    InventoryTransactionsModule,
    NotificationsModule,
    AuditLogsModule,
  ],
})
export class AppModule {}
