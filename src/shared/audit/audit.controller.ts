import { Controller, Get, Param, Query, HttpStatus, HttpCode } from '@nestjs/common'
import { AuditLedgerService } from './audit-ledger.service'
import { AuditConsumer } from './audit.consumer'

@Controller('audit')
export class AuditController {
  constructor(
    private readonly auditLedger: AuditLedgerService,
    private readonly auditConsumer: AuditConsumer
  ) {}

  /**
   * GET /audit/verify/:eventId
   * Verify integrity of a single event
   */
  @Get('verify/:eventId')
  @HttpCode(HttpStatus.OK)
  async verifyEvent(@Param('eventId') eventId: string) {
    const result = await this.auditLedger.verify(eventId)

    return {
      eventId: result.eventId,
      blockNumber: result.blockNumber.toString(),
      valid: result.valid,
      errors: result.errors,
      message: result.valid ? 'Event integrity verified' : 'Event integrity compromised'
    }
  }

  /**
   * GET /audit/trail/:aggregateId
   * Get complete audit trail for an aggregate (e.g., order)
   */
  @Get('trail/:aggregateId')
  @HttpCode(HttpStatus.OK)
  async getTrail(@Param('aggregateId') aggregateId: string) {
    const trail = await this.auditLedger.getTrail(aggregateId)

    return {
      aggregateId,
      totalEvents: trail.length,
      events: trail.map((record) => ({
        eventId: record.eventId,
        eventType: record.eventType,
        blockNumber: record.blockNumber.toString(),
        eventHash: record.eventHash,
        previousHash: record.previousHash,
        blockHash: record.blockHash,
        occurredAt: record.occurredAt,
        recordedAt: record.recordedAt,
        data: record.eventData
      }))
    }
  }

  /**
   * GET /audit/verify-chain?start=1&end=100
   * Verify chain integrity for a range of blocks
   */
  @Get('verify-chain')
  @HttpCode(HttpStatus.OK)
  async verifyChain(@Query('start') start: string, @Query('end') end: string) {
    const startBlock = BigInt(start || '1')
    const endBlock = BigInt(end || '1000')

    const result = await this.auditLedger.verifyChain(startBlock, endBlock)

    return {
      startBlock: startBlock.toString(),
      endBlock: endBlock.toString(),
      valid: result.valid,
      errors: result.errors,
      message: result.valid ? 'Chain integrity verified' : 'Chain integrity compromised'
    }
  }

  /**
   * GET /audit/status
   * Get audit consumer status
   */
  @Get('status')
  @HttpCode(HttpStatus.OK)
  async getStatus() {
    const consumerStatus = this.auditConsumer.getStatus()

    return {
      consumer: consumerStatus,
      timestamp: new Date().toISOString()
    }
  }
}
