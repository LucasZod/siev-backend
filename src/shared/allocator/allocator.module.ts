import { Module } from '@nestjs/common'
import { AllocatorService } from './allocator.service'
import { AllocatorConsumer } from './allocator.consumer'
import { AllocateOrderUseCase } from '../../orders/application/use-cases/allocate-order.use-case'
import { PubSubModule } from '../pubsub/pubsub.module'

@Module({
  imports: [PubSubModule],
  providers: [AllocatorService, AllocatorConsumer, AllocateOrderUseCase],
  exports: [AllocatorService, AllocateOrderUseCase]
})
export class AllocatorModule {}
