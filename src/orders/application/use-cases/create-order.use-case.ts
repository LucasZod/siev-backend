import { Injectable, Inject, ConflictException } from '@nestjs/common'
import { ORDER_REPOSITORY, type IOrderRepository } from '../ports/order.repository.port'
import { ORDER_STATUS, ORDER_TYPE, type OrderStateHistoryEntry } from '../../domain/entities/order.entity'
import { IdempotencyService } from '../../../shared/idempotency/idempotency.service'
import { PrismaService } from '../../../shared/prisma/prisma.service'
import * as crypto from 'crypto'
import { EventEnvelope } from 'src/shared/pubsub/pubsub.service'
import { OUTBOX_EVENT_STATUS, OUTBOX_EVENT_TYPE } from 'src/shared/outbox/outbox-relay.worker'

export interface CreateOrderDto {
  externalRequestId?: string
  idempotencyKey?: string

  type: ORDER_TYPE

  chassisNumber: string
  renavam?: string
  vehicleBrand?: string
  vehicleModel?: string
  vehicleYear?: number
  vehicleColor?: string

  currentPlate?: string

  ownerName: string
  ownerDocument: string
  ownerEmail?: string
  ownerPhone?: string

  createdBy?: string
}

export interface CreateOrderResponse {
  orderId: string
  status: ORDER_STATUS
  type: ORDER_TYPE
  chassisNumber: string
  createdAt: Date
}

@Injectable()
export class CreateOrderUseCase {
  constructor(
    @Inject(ORDER_REPOSITORY)
    private readonly orderRepository: IOrderRepository,
    private readonly idempotencyService: IdempotencyService,
    private readonly prisma: PrismaService
  ) {}

  async execute(dto: CreateOrderDto): Promise<CreateOrderResponse> {
    // ============================================================
    // LAYER 1: Redis fast-path idempotency
    // ============================================================
    if (dto.idempotencyKey) {
      const requestHash = this.idempotencyService.hashRequest(dto)
      const existing = await this.idempotencyService.begin('CREATE_ORDER', dto.idempotencyKey, requestHash)

      if (existing) {
        // Same key but different payload => conflict
        if (existing.requestHash !== requestHash) {
          throw new ConflictException('Idempotency-Key reused with different payload')
        }

        // Already completed => return cached response
        if (existing.status === 'COMPLETED' && existing.responseJson) {
          return JSON.parse(existing.responseJson) as CreateOrderResponse
        }

        // Still in progress => reject (concurrent request)
        throw new ConflictException('Request already in progress')
      }
    }

    // ============================================================
    // LAYER 2: Postgres fallback checks
    // ============================================================

    // Fallback 1: External Request ID
    if (dto.externalRequestId) {
      const existing = await this.orderRepository.findByExternalRequestId(dto.externalRequestId)
      if (existing) {
        return this.buildResponse(existing)
      }
    }

    // Fallback 2: Dedup Key (fingerprint with 24h window)
    const dedupKey = this.generateDedupKey(dto)
    const existingByDedup = await this.orderRepository.findByDedupKey(dedupKey)
    if (existingByDedup) {
      const hoursSinceCreation = (Date.now() - existingByDedup.createdAt.getTime()) / 1000 / 60 / 60
      if (hoursSinceCreation < 24) return this.buildResponse(existingByDedup)
    }

    // ============================================================
    // LAYER 3: Create Order + OutboxEvent (Atomic Transaction)
    // ============================================================

    const initialHistory: OrderStateHistoryEntry = {
      status: ORDER_STATUS.PENDING,
      timestamp: new Date(),
      changedBy: dto.createdBy,
      notes: 'Order created'
    }

    const orderId = crypto.randomUUID()
    const eventId = crypto.randomUUID()

    const result = await this.prisma.$transaction(async (tx) => {
      // Create Order
      const order = await tx.order.create({
        data: {
          id: orderId,
          externalRequestId: dto.externalRequestId,
          idempotencyKey: dto.idempotencyKey,
          dedupKey,
          type: dto.type,
          status: ORDER_STATUS.PENDING,
          chassisNumber: dto.chassisNumber,
          renavam: dto.renavam,
          vehicleBrand: dto.vehicleBrand,
          vehicleModel: dto.vehicleModel,
          vehicleYear: dto.vehicleYear,
          vehicleColor: dto.vehicleColor,
          currentPlate: dto.currentPlate,
          ownerName: dto.ownerName,
          ownerDocument: dto.ownerDocument,
          ownerEmail: dto.ownerEmail,
          ownerPhone: dto.ownerPhone,
          stateHistory: initialHistory as any,
          createdBy: dto.createdBy
        }
      })

      // Create OutboxEvent (ORDER_CREATED)
      const eventPayload: EventEnvelope = {
        eventId,
        type: OUTBOX_EVENT_TYPE.ORDER_CREATED,
        occurredAt: new Date().toISOString(),
        correlationId: dto.idempotencyKey || dto.externalRequestId || orderId,
        version: 1,
        data: {
          orderId: order.id,
          type: order.type,
          status: order.status,
          chassisNumber: order.chassisNumber,
          ownerDocument: order.ownerDocument,
          createdBy: order.createdBy,
          createdAt: order.createdAt.toISOString()
        }
      }

      await tx.outboxEvent.create({
        data: {
          eventId,
          eventType: OUTBOX_EVENT_TYPE.ORDER_CREATED,
          aggregateId: order.id,
          aggregateType: 'ORDER',
          payload: eventPayload as any,
          status: OUTBOX_EVENT_STATUS.PENDING
        }
      })

      return order
    })

    // ============================================================
    // LAYER 4: Cache response in Redis (1 hour)
    // ============================================================

    const response: CreateOrderResponse = this.buildResponse(result)

    if (dto.idempotencyKey) {
      const requestHash = this.idempotencyService.hashRequest(dto)
      await this.idempotencyService.complete('CREATE_ORDER', dto.idempotencyKey, requestHash, response)
    }

    return response
  }

  private generateDedupKey(dto: CreateOrderDto): string {
    const data = `${dto.chassisNumber}:${dto.type}:${new Date().toISOString().split('T')[0]}`
    return crypto.createHash('sha256').update(data).digest('hex')
  }

  private buildResponse(order: any): CreateOrderResponse {
    return {
      orderId: order.id,
      status: order.status,
      type: order.type,
      chassisNumber: order.chassisNumber,
      createdAt: order.createdAt
    }
  }
}
