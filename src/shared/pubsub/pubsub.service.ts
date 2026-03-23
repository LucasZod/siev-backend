import { Injectable, OnModuleInit } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { CreateSubscriptionOptions, PubSub, Topic } from '@google-cloud/pubsub'
import { LoggerService } from '../logger/logger.service'

export interface EventEnvelope {
  eventId: string
  type: string
  occurredAt: string
  correlationId: string
  version: number
  data: any
}

export enum PUB_SUB_TOPICS {
  ORDERS = 'siev.orders',
  AUDIT = 'siev.audit',
  PAYMENTS = 'siev.payments',
  VALIDATIONS = 'siev.validations',

  ORDERS_DLQ = 'siev.orders.dlq',
  AUDIT_DLQ = 'siev.audit.dlq',
  PAYMENTS_DLQ = 'siev.payments.dlq',
  VALIDATIONS_DLQ = 'siev.validations.dlq'
}

@Injectable()
export class PubSubService implements OnModuleInit {
  private pubsub: PubSub
  private topics: Map<string, Topic> = new Map()

  constructor(
    private readonly configService: ConfigService,
    private readonly logger: LoggerService
  ) {
    const projectId = this.configService.get<string>('PUBSUB_PROJECT_ID') || 'local-siev'
    const emulatorHost = this.configService.get<string>('PUBSUB_EMULATOR_HOST')

    this.pubsub = new PubSub({ projectId })

    if (emulatorHost) {
      this.logger.log(`PubSub: Using emulator at ${emulatorHost}`)
    } else {
      this.logger.log(`PubSub: Using GCP project ${projectId}`)
    }
  }

  async onModuleInit() {
    const topicNames = [
      PUB_SUB_TOPICS.ORDERS,
      PUB_SUB_TOPICS.AUDIT,
      PUB_SUB_TOPICS.ORDERS_DLQ,
      PUB_SUB_TOPICS.AUDIT_DLQ
    ]
    for (const topicName of topicNames) {
      await this.createTopic(topicName)
    }
  }

  async createTopic(topicName: string): Promise<void> {
    try {
      const topic = this.pubsub.topic(topicName)
      const [exists] = await topic.exists()

      if (!exists) {
        await this.pubsub.createTopic(topicName)
        this.logger.log(`PubSub: Created topic ${topicName}`)
      }

      this.topics.set(topicName, topic)
      this.logger.debug(`PubSub: Topic ${topicName} is ready`)
    } catch (error) {
      this.logger.error(`PubSub: Failed to create topic ${topicName}`, error)
      throw error
    }
  }

  async publish(topicName: string, event: EventEnvelope): Promise<string> {
    try {
      let topic = this.topics.get(topicName)

      if (!topic) {
        topic = this.pubsub.topic(topicName)
        this.topics.set(topicName, topic)
      }

      const messageId = await topic.publishMessage({
        data: Buffer.from(JSON.stringify(event)),
        attributes: {
          eventId: event.eventId,
          eventType: event.type,
          correlationId: event.correlationId,
          version: event.version.toString()
        }
      })

      this.logger.debug(`PubSub: Published event ${event.eventId} to ${topicName} (messageId: ${messageId})`)
      return messageId
    } catch (error) {
      this.logger.error(`PubSub: Failed to publish event ${event.eventId} to ${topicName}`, error)
      throw error
    }
  }

  getTopic(topicName: PUB_SUB_TOPICS): Topic | undefined {
    return this.topics.get(topicName)
  }

  async createSubscription(topicName: PUB_SUB_TOPICS, subscriptionName: string): Promise<void> {
    try {
      const topic = this.pubsub.topic(topicName)
      const [exists] = await topic.exists()

      if (!exists) {
        await this.pubsub.createTopic(topicName)
        this.topics.set(topicName, topic)
        this.logger.log(`PubSub: Created topic ${topicName}`)
      }

      const subscription = topic.subscription(subscriptionName)
      const [subExists] = await subscription.exists()

      if (!subExists) {
        const subscriptionProps = this.getSubscriptionProps(topicName)
        await topic.createSubscription(subscriptionName, subscriptionProps)
        this.logger.log(`PubSub: Created subscription ${subscriptionName} for topic ${topicName}`)
      }
    } catch (error) {
      this.logger.error(`PubSub: Failed to create subscription ${subscriptionName}`, error)
      throw error
    }
  }

  getSubscriptionProps(topicName: PUB_SUB_TOPICS): CreateSubscriptionOptions {
    const projectId = this.configService.get<string>('PUBSUB_PROJECT_ID') || 'local-siev'
    const deadLetterTopicName = this.getDlqTopic(topicName)

    return {
      ackDeadlineSeconds: 60, // this means that the subscriber has 60 seconds to acknowledge the message before it is redelivered
      messageRetentionDuration: { seconds: 604800 }, // messages are retained for 7 days
      retryPolicy: {
        minimumBackoff: { seconds: 10 }, // minimum backoff time between retries
        maximumBackoff: { seconds: 600 } // maximum backoff time between retries
      },
      deadLetterPolicy: {
        maxDeliveryAttempts: 5, // maximum number of delivery attempts before sending to dead letter topic
        deadLetterTopic: `projects/${projectId}/topics/${deadLetterTopicName}`
      }
    }
  }

  private getDlqTopic(topicName: PUB_SUB_TOPICS): string | null {
    return (
      {
        [PUB_SUB_TOPICS.ORDERS]: PUB_SUB_TOPICS.ORDERS_DLQ,
        [PUB_SUB_TOPICS.AUDIT]: PUB_SUB_TOPICS.AUDIT_DLQ,
        [PUB_SUB_TOPICS.PAYMENTS]: PUB_SUB_TOPICS.PAYMENTS_DLQ,
        [PUB_SUB_TOPICS.VALIDATIONS]: PUB_SUB_TOPICS.VALIDATIONS_DLQ
      }[topicName] || null
    )
  }
}
