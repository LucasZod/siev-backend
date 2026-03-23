import { Module } from '@nestjs/common'
import { AppController } from './app.controller'
import { AppService } from './app.service'
import { ConfigModule } from './shared/config/config.module'
import { LoggerModule } from './shared/logger/logger.module'
import { PrismaModule } from './shared/prisma/prisma.module'
import { RedisModule } from './shared/redis/redis.module'
import { PubSubModule } from './shared/pubsub/pubsub.module'
import { OutboxModule } from './shared/outbox/outbox.module'
import { AuditModule } from './shared/audit/audit.module'
import { AllocatorModule } from './shared/allocator/allocator.module'
import { AuthModule } from './auth/auth.module'
import { CompaniesModule } from './companies/companies.module'
import { OrdersModule } from './orders/orders.module'
import { HttpExceptionFilter } from './shared/filters/http-exception.filter'

@Module({
  imports: [
    ConfigModule,
    LoggerModule,
    PrismaModule,
    RedisModule,
    PubSubModule,
    OutboxModule,
    AuditModule,
    AllocatorModule,
    AuthModule,
    CompaniesModule,
    OrdersModule
  ],
  controllers: [AppController],
  providers: [AppService, HttpExceptionFilter]
})
export class AppModule {}
