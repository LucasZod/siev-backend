import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common'
import { PrismaService } from '../../../shared/prisma/prisma.service'
import { AllocatorService } from '../../../shared/allocator/allocator.service'
import { LoggerService } from '../../../shared/logger/logger.service'
import { ORDER_STATUS, OrderStateHistoryEntry } from '../../domain/entities/order.entity'
import { EventEnvelope } from '../../../shared/pubsub/pubsub.service'
import * as crypto from 'crypto'

@Injectable()
export class AllocateOrderUseCase {
  constructor(
    private readonly prisma: PrismaService,
    private readonly allocator: AllocatorService,
    private readonly logger: LoggerService
  ) {}

  async execute(orderId: string, allocatedBy?: string) {
    // 1. Buscar ordem
    const order = await this.prisma.order.findUnique({
      where: { id: orderId }
    })

    if (!order) {
      throw new NotFoundException(`Order ${orderId} not found`)
    }

    // 2. Validar status
    if (order.status !== ORDER_STATUS.PENDING) {
      throw new BadRequestException(`Order ${orderId} cannot be allocated (status: ${order.status}, expected: PENDING)`)
    }

    if (order.companyId) {
      this.logger.warn(`Order ${orderId} already has companyId ${order.companyId}, reallocating...`)
    }

    // 3. Realizar alocação usando RWA
    const allocation = await this.allocator.allocateOrder(orderId)

    // 4. Criar entrada no histórico de estados
    const newHistoryEntry: OrderStateHistoryEntry = {
      status: ORDER_STATUS.ASSIGNED,
      timestamp: new Date(),
      changedBy: allocatedBy || 'allocator-system',
      notes: `Allocated to ${allocation.companyName} (weight: ${allocation.allocationWeight}/${allocation.totalWeight}, seed: ${allocation.allocationSeed})`
    }

    const updatedHistory = [...((order.stateHistory as any[]) || []), newHistoryEntry]

    // 5. Atualizar ordem em transação atômica (Order + OutboxEvent)
    const eventId = crypto.randomUUID()

    const result = await this.prisma.$transaction(async (tx) => {
      // Atualizar ordem
      const updatedOrder = await tx.order.update({
        where: { id: orderId },
        data: {
          status: ORDER_STATUS.ASSIGNED,
          companyId: allocation.companyId,
          allocationSeed: allocation.allocationSeed,
          allocationWeight: allocation.allocationWeight,
          allocatedAt: new Date(),
          stateHistory: updatedHistory as any,
          updatedBy: allocatedBy || 'allocator-system'
        },
        include: {
          company: {
            select: {
              id: true,
              legalName: true,
              tradeName: true
            }
          }
        }
      })

      // Criar OutboxEvent (ORDER_ASSIGNED)
      const eventPayload: EventEnvelope = {
        eventId,
        type: 'ORDER_ASSIGNED',
        occurredAt: new Date().toISOString(),
        correlationId: order.externalRequestId || order.idempotencyKey || orderId,
        version: 1,
        data: {
          orderId: updatedOrder.id,
          companyId: updatedOrder.companyId,
          companyName: allocation.companyName,
          allocationSeed: allocation.allocationSeed,
          allocationWeight: allocation.allocationWeight,
          totalCandidates: allocation.totalCandidates,
          totalWeight: allocation.totalWeight,
          allocatedAt: updatedOrder.allocatedAt?.toISOString(),
          allocatedBy: allocatedBy || 'allocator-system'
        }
      }

      await tx.outboxEvent.create({
        data: {
          eventId,
          eventType: 'ORDER_ASSIGNED',
          aggregateId: orderId,
          aggregateType: 'ORDER',
          payload: eventPayload as any,
          status: 'PENDING'
        }
      })

      return updatedOrder
    })

    this.logger.log(
      `AllocateOrder: Order ${orderId} allocated to ${allocation.companyName} ` +
        `(${allocation.allocationWeight}/${allocation.totalWeight})`
    )

    return {
      orderId: result.id,
      status: result.status,
      companyId: result.companyId,
      companyName: allocation.companyName,
      allocationSeed: result.allocationSeed,
      allocationWeight: result.allocationWeight,
      allocatedAt: result.allocatedAt
    }
  }
}
