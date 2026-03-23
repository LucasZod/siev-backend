import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { Subscription, Message } from '@google-cloud/pubsub'
import { AuditLedgerService } from './audit-ledger.service'
import { PrismaService } from '../prisma/prisma.service'
import { LoggerService } from '../logger/logger.service'
import { type EventEnvelope, PUB_SUB_TOPICS, PubSubService } from '../pubsub/pubsub.service'

@Injectable()
export class AuditConsumer implements OnModuleInit, OnModuleDestroy {
  private isRunning = false
  private subscription?: Subscription

  constructor(
    private readonly config: ConfigService,
    private readonly auditLedger: AuditLedgerService,
    private readonly prisma: PrismaService,
    private readonly logger: LoggerService,
    private readonly pubsub: PubSubService
  ) {}

  async onModuleInit() {
    const enabled = this.config.get<string>('AUDIT_CONSUMER_ENABLED') !== 'false'

    if (enabled) {
      await this.start()
    } else {
      this.logger.warn('AuditConsumer: Consumer is DISABLED')
    }
  }

  async onModuleDestroy() {
    await this.stop()
  }

  async start() {
    if (this.isRunning) {
      this.logger.warn('AuditConsumer: Already running')
      return
    }

    try {
      // Ensure topic exists
      const topicName = PUB_SUB_TOPICS.AUDIT
      let topic = this.pubsub.getTopic(topicName)
      if (!topic) {
        await this.pubsub.createTopic(topicName)
        topic = this.pubsub.getTopic(topicName)
      }

      // Ensure subscription exists
      const subscriptionName = 'audit-ledger-sub'
      this.subscription = topic!.subscription(subscriptionName)
      const [subExists] = await this.subscription.exists()

      if (!subExists) {
        await this.pubsub.createSubscription(topicName, subscriptionName)
        this.logger.log(`AuditConsumer: Created subscription ${subscriptionName}`)
      }

      // Start listening
      this.subscription.on('message', (message) => this.handleMessage(message))
      this.subscription.on('error', (error: any) => {
        this.logger.error('AuditConsumer: Subscription error', error)
      })

      this.isRunning = true
      this.logger.log('AuditConsumer: Started listening to audit events')
    } catch (error) {
      this.logger.error('AuditConsumer: Failed to start', error)
      throw error
    }
  }

  async stop() {
    if (this.subscription) {
      await this.subscription.close()
      this.subscription = undefined
      this.isRunning = false
      this.logger.log('AuditConsumer: Stopped')
    }
  }

  private async handleMessage(message: Message) {
    try {
      const event: EventEnvelope = JSON.parse(message.data.toString())

      this.logger.debug(`AuditConsumer: Processing event ${event.eventId} (${event.type})`)

      // Idempotency check: has this event already been processed?
      const existing = await this.prisma.auditLedger.findUnique({
        where: { eventId: event.eventId }
      })

      if (existing) {
        this.logger.debug(`AuditConsumer: Event ${event.eventId} already processed, skipping`)
        message.ack()
        return
      }
      await this.auditLedger.append(event)
      message.ack()

      this.logger.debug(`AuditConsumer: Event ${event.eventId} recorded in ledger`)
    } catch (error) {
      message.nack()
      this.logger.error(`AuditConsumer: Error processing message`, error)
    }
  }

  getStatus() {
    return {
      isRunning: this.isRunning,
      subscriptionName: this.subscription?.name || null
    }
  }
}
