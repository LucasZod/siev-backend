import { Module } from '@nestjs/common'
import { OrdersController } from './presentation/controllers/orders.controller'
import { CreateOrderUseCase } from './application/use-cases/create-order.use-case'
import { GetOrderUseCase } from './application/use-cases/get-order.use-case'
import { ListOrdersUseCase } from './application/use-cases/list-orders.use-case'
import { UpdateOrderStatusUseCase } from './application/use-cases/update-order-status.use-case'
import { CancelOrderUseCase } from './application/use-cases/cancel-order.use-case'
import { OrderRepository } from './infra/repositories/order.repository'
import { ORDER_REPOSITORY } from './application/ports/order.repository.port'
import { IdempotencyModule } from '../shared/idempotency/idempotency.module'

@Module({
  imports: [IdempotencyModule],
  controllers: [OrdersController],
  providers: [
    CreateOrderUseCase,
    GetOrderUseCase,
    ListOrdersUseCase,
    UpdateOrderStatusUseCase,
    CancelOrderUseCase,
    {
      provide: ORDER_REPOSITORY,
      useClass: OrderRepository
    }
  ],
  exports: [ORDER_REPOSITORY]
})
export class OrdersModule {}
