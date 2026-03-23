import { Injectable } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { LoggerService } from '../logger/logger.service'
import { createHash } from 'crypto'
import type { EventEnvelope } from '../pubsub/pubsub.service'

export interface AuditRecord {
  eventId: string
  eventType: string
  aggregateId: string
  aggregateType: string
  eventData: any
  eventHash: string
  previousHash: string | null
  blockHash: string
  blockNumber: bigint
  occurredAt: Date
  recordedAt: Date
}

export interface VerificationResult {
  valid: boolean
  eventId: string
  blockNumber: bigint
  errors: string[]
}

@Injectable()
export class AuditLedgerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: LoggerService
  ) {}

  /**
   * Append event to blockchain ledger
   */
  async append(event: EventEnvelope): Promise<AuditRecord> {
    // Get the last block to chain from
    const lastBlock = await this.prisma.auditLedger.findFirst({
      orderBy: { blockNumber: 'desc' },
      select: { blockHash: true, blockNumber: true }
    })

    const previousHash = lastBlock?.blockHash || null
    const blockNumber = lastBlock ? BigInt(lastBlock.blockNumber) + BigInt(1) : BigInt(1)

    // Calculate hashes
    const eventHash = this.hashEvent(event.data)
    const blockHash = this.hashBlock(eventHash, previousHash)

    // Store in ledger
    const record = await this.prisma.auditLedger.create({
      data: {
        eventId: event.eventId,
        eventType: event.type,
        aggregateId: this.extractAggregateId(event),
        aggregateType: this.extractAggregateType(event),
        eventData: event.data,
        eventHash,
        previousHash,
        blockHash,
        blockNumber,
        occurredAt: new Date(event.occurredAt)
      }
    })

    this.logger.debug(`Audit: Appended block ${blockNumber} (eventId: ${event.eventId})`)

    return record as AuditRecord
  }

  /**
   * Verify single event integrity
   */
  async verify(eventId: string): Promise<VerificationResult> {
    const block = await this.prisma.auditLedger.findUnique({
      where: { eventId }
    })

    if (!block) {
      return {
        valid: false,
        eventId,
        blockNumber: BigInt(0),
        errors: ['Event not found in ledger']
      }
    }

    const errors: string[] = []

    // 1. Verify event hash
    const expectedEventHash = this.hashEvent(block.eventData)
    if (block.eventHash !== expectedEventHash) {
      errors.push(`Event hash mismatch: expected ${expectedEventHash}, got ${block.eventHash}`)
    }

    // 2. Verify block hash
    const expectedBlockHash = this.hashBlock(block.eventHash, block.previousHash)
    if (block.blockHash !== expectedBlockHash) {
      errors.push(`Block hash mismatch: expected ${expectedBlockHash}, got ${block.blockHash}`)
    }

    // 3. Verify chain (check if previous block exists and matches)
    if (block.previousHash) {
      const previousBlock = await this.prisma.auditLedger.findFirst({
        where: { blockNumber: BigInt(block.blockNumber) - BigInt(1) }
      })

      if (!previousBlock) {
        errors.push('Previous block not found in chain')
      } else if (previousBlock.blockHash !== block.previousHash) {
        errors.push(
          `Chain broken: previous block hash is ${previousBlock.blockHash}, but this block references ${block.previousHash}`
        )
      }
    }

    return {
      valid: errors.length === 0,
      eventId: block.eventId,
      blockNumber: block.blockNumber,
      errors
    }
  }

  /**
   * Verify chain integrity from start to end block
   */
  async verifyChain(startBlock: bigint, endBlock: bigint): Promise<{ valid: boolean; errors: string[] }> {
    const blocks = await this.prisma.auditLedger.findMany({
      where: {
        blockNumber: {
          gte: startBlock,
          lte: endBlock
        }
      },
      orderBy: { blockNumber: 'asc' }
    })

    const errors: string[] = []

    for (let i = 0; i < blocks.length; i++) {
      const block = blocks[i]

      // Verify event hash
      const expectedEventHash = this.hashEvent(block.eventData)
      if (block.eventHash !== expectedEventHash) {
        errors.push(`Block ${block.blockNumber}: Event hash mismatch`)
      }

      // Verify block hash
      const expectedBlockHash = this.hashBlock(block.eventHash, block.previousHash)
      if (block.blockHash !== expectedBlockHash) {
        errors.push(`Block ${block.blockNumber}: Block hash mismatch`)
      }

      // Verify chain linkage
      if (i > 0) {
        const prevBlock = blocks[i - 1]
        if (block.previousHash !== prevBlock.blockHash) {
          errors.push(`Block ${block.blockNumber}: Chain broken (previous hash mismatch)`)
        }
      }
    }

    return {
      valid: errors.length === 0,
      errors
    }
  }

  /**
   * Create daily checkpoint
   */
  async createCheckpoint(date: Date): Promise<any> {
    const startOfDay = new Date(date)
    startOfDay.setHours(0, 0, 0, 0)

    const endOfDay = new Date(date)
    endOfDay.setHours(23, 59, 59, 999)

    const blocks = await this.prisma.auditLedger.findMany({
      where: {
        occurredAt: {
          gte: startOfDay,
          lte: endOfDay
        }
      },
      orderBy: { blockNumber: 'asc' }
    })

    if (blocks.length === 0) {
      this.logger.warn(`Audit: No blocks found for checkpoint date ${date.toISOString().split('T')[0]}`)
      return null
    }

    const startBlockNumber = blocks[0].blockNumber
    const endBlockNumber = blocks[blocks.length - 1].blockNumber
    const totalBlocks = blocks.length

    // Calculate root hash from all block hashes
    const allHashes = blocks.map((b) => b.blockHash).join('')
    const rootHash = createHash('sha256').update(allHashes).digest('hex')

    const checkpoint = await this.prisma.auditCheckpoint.create({
      data: {
        checkpointDate: startOfDay,
        startBlockNumber,
        endBlockNumber,
        totalBlocks,
        rootHash
      }
    })

    this.logger.log(
      `Audit: Created checkpoint for ${startOfDay.toISOString().split('T')[0]} (blocks ${startBlockNumber}-${endBlockNumber}, rootHash: ${rootHash})`
    )

    return checkpoint
  }

  /**
   * Get audit trail for aggregate
   */
  async getTrail(aggregateId: string): Promise<AuditRecord[]> {
    const records = await this.prisma.auditLedger.findMany({
      where: { aggregateId },
      orderBy: { blockNumber: 'asc' }
    })

    return records as AuditRecord[]
  }

  /**
   * Hash event data (SHA-256)
   */
  private hashEvent(eventData: any): string {
    const canonical = JSON.stringify(eventData, Object.keys(eventData).sort())
    return createHash('sha256').update(canonical).digest('hex')
  }

  /**
   * Hash block (SHA-256 of eventHash + previousHash)
   */
  private hashBlock(eventHash: string, previousHash: string | null): string {
    const data = `${eventHash}:${previousHash || 'genesis'}`
    return createHash('sha256').update(data).digest('hex')
  }

  private extractAggregateId(event: EventEnvelope): string {
    return event.data.orderId || event.data.paymentId || event.data.aggregateId || 'unknown'
  }

  private extractAggregateType(event: EventEnvelope): string {
    if (event.type.startsWith('ORDER_')) return 'ORDER'
    if (event.type.startsWith('PAYMENT_')) return 'PAYMENT'
    if (event.type.startsWith('VALIDATION_')) return 'VALIDATION'
    return 'UNKNOWN'
  }
}
