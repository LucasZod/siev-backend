import { Injectable } from '@nestjs/common'
import { PrismaService } from '../../../shared/prisma/prisma.service'
import { Order, ORDER_STATUS, ORDER_TYPE, type OrderStateHistoryEntry } from '../../domain/entities/order.entity'
import { FindAllOrdersFilters, IOrderRepository } from 'src/orders/application/ports/order.repository.port'

@Injectable()
export class OrderRepository implements IOrderRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string): Promise<Order | null> {
    const order = await this.prisma.order.findUnique({
      where: { id }
    })

    return order ? this.toDomain(order) : null
  }

  async findByExternalRequestId(externalRequestId: string): Promise<Order | null> {
    const order = await this.prisma.order.findUnique({
      where: { externalRequestId }
    })

    return order ? this.toDomain(order) : null
  }

  async findByIdempotencyKey(idempotencyKey: string): Promise<Order | null> {
    const order = await this.prisma.order.findUnique({
      where: { idempotencyKey }
    })

    return order ? this.toDomain(order) : null
  }

  async findByDedupKey(dedupKey: string): Promise<Order | null> {
    const order = await this.prisma.order.findFirst({
      where: { dedupKey }
    })

    return order ? this.toDomain(order) : null
  }

  async findAll(filters?: FindAllOrdersFilters): Promise<Order[]> {
    const orders = await this.prisma.order.findMany({
      where: {
        status: filters?.status,
        type: filters?.type,
        companyId: filters?.companyId,
        chassisNumber: filters?.chassisNumber,
        ownerDocument: filters?.ownerDocument,
        createdAt: {
          gte: filters?.createdAfter,
          lte: filters?.createdBefore
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    })

    return orders.map(this.toDomain)
  }

  async create(data: Omit<Order, 'id' | 'createdAt' | 'updatedAt'>): Promise<Order> {
    const order = await this.prisma.order.create({
      data: {
        externalRequestId: data.externalRequestId,
        idempotencyKey: data.idempotencyKey,
        dedupKey: data.dedupKey,
        type: data.type,
        status: data.status,
        chassisNumber: data.chassisNumber,
        renavam: data.renavam,
        vehicleBrand: data.vehicleBrand,
        vehicleModel: data.vehicleModel,
        vehicleYear: data.vehicleYear,
        vehicleColor: data.vehicleColor,
        currentPlate: data.currentPlate,
        ownerName: data.ownerName,
        ownerDocument: data.ownerDocument,
        ownerEmail: data.ownerEmail,
        ownerPhone: data.ownerPhone,
        companyId: data.companyId,
        allocationSeed: data.allocationSeed,
        allocationWeight: data.allocationWeight,
        allocatedAt: data.allocatedAt,
        paymentIntentId: data.paymentIntentId,
        paymentAmount: data.paymentAmount,
        paidAt: data.paidAt,
        validatedAt: data.validatedAt,
        validationNotes: data.validationNotes,
        crlveDocumentId: data.crlveDocumentId,
        crlveIssuedAt: data.crlveIssuedAt,
        stateHistory: data.stateHistory as any,
        createdBy: data.createdBy,
        updatedBy: data.updatedBy,
        cancelledAt: data.cancelledAt,
        cancelledBy: data.cancelledBy,
        cancellationReason: data.cancellationReason
      }
    })

    return this.toDomain(order)
  }

  async update(id: string, data: Partial<Order>): Promise<Order> {
    const order = await this.prisma.order.update({
      where: { id },
      data: {
        status: data.status,
        companyId: data.companyId,
        allocationSeed: data.allocationSeed,
        allocationWeight: data.allocationWeight,
        allocatedAt: data.allocatedAt,
        paymentIntentId: data.paymentIntentId,
        paymentAmount: data.paymentAmount,
        paidAt: data.paidAt,
        validatedAt: data.validatedAt,
        validationNotes: data.validationNotes,
        crlveDocumentId: data.crlveDocumentId,
        crlveIssuedAt: data.crlveIssuedAt,
        stateHistory: data.stateHistory as any,
        updatedBy: data.updatedBy,
        cancelledAt: data.cancelledAt,
        cancelledBy: data.cancelledBy,
        cancellationReason: data.cancellationReason
      }
    })

    return this.toDomain(order)
  }

  async delete(id: string): Promise<void> {
    await this.prisma.order.delete({
      where: { id }
    })
  }

  private toDomain(order: any): Order {
    return {
      id: order.id,
      externalRequestId: order.externalRequestId ?? undefined,
      idempotencyKey: order.idempotencyKey ?? undefined,
      dedupKey: order.dedupKey ?? undefined,
      type: order.type as ORDER_TYPE,
      status: order.status as ORDER_STATUS,
      chassisNumber: order.chassisNumber,
      renavam: order.renavam ?? undefined,
      vehicleBrand: order.vehicleBrand ?? undefined,
      vehicleModel: order.vehicleModel ?? undefined,
      vehicleYear: order.vehicleYear ?? undefined,
      vehicleColor: order.vehicleColor ?? undefined,
      currentPlate: order.currentPlate ?? undefined,
      ownerName: order.ownerName,
      ownerDocument: order.ownerDocument,
      ownerEmail: order.ownerEmail ?? undefined,
      ownerPhone: order.ownerPhone ?? undefined,
      companyId: order.companyId ?? undefined,
      allocationSeed: order.allocationSeed ?? undefined,
      allocationWeight: order.allocationWeight ?? undefined,
      allocatedAt: order.allocatedAt ?? undefined,
      paymentIntentId: order.paymentIntentId ?? undefined,
      paymentAmount: order.paymentAmount ?? undefined,
      paidAt: order.paidAt ?? undefined,
      validatedAt: order.validatedAt ?? undefined,
      validationNotes: order.validationNotes ?? undefined,
      crlveDocumentId: order.crlveDocumentId ?? undefined,
      crlveIssuedAt: order.crlveIssuedAt ?? undefined,
      stateHistory: (order.stateHistory as OrderStateHistoryEntry[]) ?? undefined,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
      createdBy: order.createdBy ?? undefined,
      updatedBy: order.updatedBy ?? undefined,
      cancelledAt: order.cancelledAt ?? undefined,
      cancelledBy: order.cancelledBy ?? undefined,
      cancellationReason: order.cancellationReason ?? undefined
    }
  }
}
