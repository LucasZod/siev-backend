import { Module } from '@nestjs/common'
import { OutboxRelayWorker } from './outbox-relay.worker'
import { PubSubModule } from '../pubsub/pubsub.module'

@Module({
  imports: [PubSubModule],
  providers: [OutboxRelayWorker],
  exports: [OutboxRelayWorker]
})
export class OutboxModule {}
