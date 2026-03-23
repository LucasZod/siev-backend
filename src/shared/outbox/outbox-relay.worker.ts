import { Injectable, OnModuleInit } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { PrismaService } from '../prisma/prisma.service'
import { PUB_SUB_TOPICS, PubSubService, type EventEnvelope } from '../pubsub/pubsub.service'
import { LoggerService } from '../logger/logger.service'
import { OutboxEvent } from '@prisma/client'

export enum OUTBOX_EVENT_STATUS {
  PENDING = 'PENDING',
  SENT = 'SENT',
  FAILED = 'FAILED'
}

export enum OUTBOX_EVENT_TYPE {
  ORDER_CREATED = 'ORDER_CREATED',
  ORDER_UPDATED = 'ORDER_UPDATED',
  PAYMENT_PROCESSED = 'PAYMENT_PROCESSED',
  VALIDATION_COMPLETED = 'VALIDATION_COMPLETED'
}

@Injectable()
export class OutboxRelayWorker implements OnModuleInit {
  private isRunning = false
  private intervalId?: NodeJS.Timeout
  private readonly pollIntervalMs: number
  private readonly maxRetries: number
  private readonly batchSize: number

  constructor(
    private readonly prisma: PrismaService,
    private readonly pubsub: PubSubService,
    private readonly config: ConfigService,
    private readonly logger: LoggerService
  ) {
    this.pollIntervalMs = this.config.get<number>('OUTBOX_POLL_INTERVAL_MS') || 5000
    this.maxRetries = this.config.get<number>('OUTBOX_MAX_RETRIES') || 5
    this.batchSize = this.config.get<number>('OUTBOX_BATCH_SIZE') || 50
  }

  async onModuleInit() {
    const enabled = this.config.get<string>('OUTBOX_RELAY_ENABLED') !== 'false'

    if (enabled) {
      this.logger.log(`OutboxRelay: Starting worker (interval: ${this.pollIntervalMs}ms, batch: ${this.batchSize})`)
      this.start()
    } else {
      this.logger.warn('OutboxRelay: Worker is DISABLED')
    }
  }

  start() {
    if (this.isRunning) {
      this.logger.warn('OutboxRelay: Worker already running')
      return
    }

    this.isRunning = true
    this.intervalId = setInterval(() => this.processBatch(), this.pollIntervalMs)
    this.logger.log('OutboxRelay: Worker started')
  }

  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId)
      this.intervalId = undefined
      this.isRunning = false
      this.logger.log('OutboxRelay: Worker stopped')
    }
  }

  private async processBatch() {
    try {
      // Fetch PENDING events (oldest first)
      const events = await this.prisma.outboxEvent.findMany({
        where: {
          OR: [
            { status: OUTBOX_EVENT_STATUS.PENDING },
            {
              status: OUTBOX_EVENT_STATUS.FAILED,
              retries: { lt: this.maxRetries }
            }
          ]
        },
        orderBy: { createdAt: 'asc' },
        take: this.batchSize
      })

      if (events.length === 0) return

      this.logger.debug(`OutboxRelay: Processing ${events.length} events`)

      for (const event of events) {
        await this.processEvent(event)
      }
    } catch (error) {
      this.logger.error('OutboxRelay: Error processing batch', error)
    }
  }

  private async processEvent(event: OutboxEvent) {
    try {
      const payload = event.payload as unknown as EventEnvelope
      const topicName = this.getTopicForEventType(event.eventType)

      // Publish to specific topic (siev.orders, etc)
      await this.pubsub.publish(topicName, payload)

      // Also publish to audit topic (ALL events go to audit)
      await this.pubsub.publish(PUB_SUB_TOPICS.AUDIT, payload)

      // Mark as SENT
      await this.prisma.outboxEvent.update({
        where: { id: event.id },
        data: {
          status: OUTBOX_EVENT_STATUS.SENT,
          sentAt: new Date(),
          lastError: null
        }
      })

      this.logger.debug(`OutboxRelay: Event ${event.eventId} sent successfully`)
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error'

      // Increment retries and mark as FAILED
      await this.prisma.outboxEvent.update({
        where: { id: event.id },
        data: {
          status: OUTBOX_EVENT_STATUS.FAILED,
          retries: { increment: 1 },
          lastError: errorMessage
        }
      })

      this.logger.error(
        `OutboxRelay: Failed to process event ${event.eventId} (retry ${event.retries + 1}/${this.maxRetries})`,
        error
      )
    }
  }

  private getTopicForEventType(eventType: string): string {
    // Route events to appropriate topics
    if (eventType.startsWith('ORDER_')) {
      return PUB_SUB_TOPICS.ORDERS
    }

    if (eventType.startsWith('PAYMENT_')) {
      return PUB_SUB_TOPICS.PAYMENTS
    }

    if (eventType.startsWith('VALIDATION_')) {
      return PUB_SUB_TOPICS.VALIDATIONS
    }

    // All events also go to audit topic
    return PUB_SUB_TOPICS.AUDIT
  }

  async getStats() {
    const [pending, failed, sent] = await Promise.all([
      this.prisma.outboxEvent.count({ where: { status: OUTBOX_EVENT_STATUS.PENDING } }),
      this.prisma.outboxEvent.count({ where: { status: OUTBOX_EVENT_STATUS.FAILED } }),
      this.prisma.outboxEvent.count({ where: { status: OUTBOX_EVENT_STATUS.SENT } })
    ])

    return {
      pending,
      failed,
      sent,
      isRunning: this.isRunning,
      pollIntervalMs: this.pollIntervalMs,
      batchSize: this.batchSize
    }
  }
}
