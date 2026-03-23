import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { Subscription, Message } from '@google-cloud/pubsub'
import { AllocateOrderUseCase } from '../../orders/application/use-cases/allocate-order.use-case'
import { PrismaService } from '../prisma/prisma.service'
import { LoggerService } from '../logger/logger.service'
import { PubSubService, PUB_SUB_TOPICS, type EventEnvelope } from '../pubsub/pubsub.service'
import { ORDER_STATUS } from 'src/orders/domain/entities/order.entity'
import { OUTBOX_EVENT_TYPE } from '../outbox/outbox-relay.worker'

@Injectable()
export class AllocatorConsumer implements OnModuleInit, OnModuleDestroy {
  private subscription?: Subscription
  private isRunning = false

  constructor(
    private readonly config: ConfigService,
    private readonly allocateOrder: AllocateOrderUseCase,
    private readonly pubsub: PubSubService,
    private readonly prisma: PrismaService,
    private readonly logger: LoggerService
  ) {}

  async onModuleInit() {
    const enabled = this.config.get<string>('ALLOCATOR_CONSUMER_ENABLED') !== 'false'

    if (enabled) {
      await this.start()
    } else {
      this.logger.warn('AllocatorConsumer: Consumer is DISABLED')
    }
  }

  async onModuleDestroy() {
    await this.stop()
  }

  async start() {
    if (this.isRunning) {
      this.logger.warn('AllocatorConsumer: Already running')
      return
    }

    try {
      const topicName = PUB_SUB_TOPICS.ORDERS
      const subscriptionName = 'allocator-sub'

      // Ensure topic exists
      let topic = this.pubsub.getTopic(topicName)
      if (!topic) {
        await this.pubsub.createTopic(topicName)
        topic = this.pubsub.getTopic(topicName)
      }

      // Create subscription if not exists (with retry policy from PubSubService)
      await this.pubsub.createSubscription(topicName, subscriptionName)

      // Get subscription instance
      this.subscription = topic!.subscription(subscriptionName)

      // Start listening
      this.subscription.on('message', (message) => this.handleMessage(message))
      this.subscription.on('error', (error: any) => {
        this.logger.error('AllocatorConsumer: Subscription error', error)
      })

      this.isRunning = true
      this.logger.log('AllocatorConsumer: Started listening to order events')
    } catch (error) {
      this.logger.error('AllocatorConsumer: Failed to start', error)
      throw error
    }
  }

  async stop() {
    if (this.subscription) {
      await this.subscription.close()
      this.subscription = undefined
      this.isRunning = false
      this.logger.log('AllocatorConsumer: Stopped')
    }
  }

  private async handleMessage(message: Message) {
    try {
      const event: EventEnvelope = JSON.parse(message.data.toString())

      // Filtrar apenas eventos ORDER_CREATED
      if (event.type !== OUTBOX_EVENT_TYPE.ORDER_CREATED) {
        message.ack() // Ignora outros eventos
        return
      }

      const orderId = event.data.orderId

      this.logger.debug(`AllocatorConsumer: Processing ORDER_CREATED for ${orderId}`)

      // Idempotency check: verificar se ordem já foi alocada
      const order = await this.prisma.order.findUnique({
        where: { id: orderId },
        select: { status: true, companyId: true }
      })

      if (!order) {
        this.logger.warn(`AllocatorConsumer: Order ${orderId} not found, skipping`)
        message.ack()
        return
      }

      // Se já foi alocada (status != PENDING ou já tem companyId), ignora
      if (order.status !== ORDER_STATUS.PENDING || order.companyId) {
        this.logger.debug(`AllocatorConsumer: Order ${orderId} already allocated, skipping`)
        message.ack()
        return
      }

      // Executar alocação
      await this.allocateOrder.execute(orderId, 'allocator-consumer')

      // Ack message
      message.ack()

      this.logger.log(`AllocatorConsumer: Order ${orderId} allocated successfully`)
    } catch (error) {
      this.logger.error(`AllocatorConsumer: Error processing message`, error)

      // Se erro é recoverable (ex: sem estampadores disponíveis temporariamente)
      // NACK para retry
      message.nack()
    }
  }

  getStatus() {
    return {
      isRunning: this.isRunning,
      subscriptionName: this.subscription?.name || null
    }
  }
}
