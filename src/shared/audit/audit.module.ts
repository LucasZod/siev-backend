import { Module } from '@nestjs/common'
import { AuditLedgerService } from './audit-ledger.service'
import { AuditConsumer } from './audit.consumer'
import { AuditController } from './audit.controller'
import { PubSubModule } from '../pubsub/pubsub.module'

@Module({
  imports: [PubSubModule],
  controllers: [AuditController],
  providers: [AuditLedgerService, AuditConsumer],
  exports: [AuditLedgerService]
})
export class AuditModule {}
