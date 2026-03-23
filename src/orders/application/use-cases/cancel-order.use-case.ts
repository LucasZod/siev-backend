import { Injectable, Inject, NotFoundException, BadRequestException } from '@nestjs/common'
import { ORDER_REPOSITORY, type IOrderRepository } from '../ports/order.repository.port'
import { ORDER_STATUS, type OrderStateHistoryEntry } from '../../domain/entities/order.entity'

@Injectable()
export class CancelOrderUseCase {
  constructor(
    @Inject(ORDER_REPOSITORY)
    private readonly orderRepository: IOrderRepository
  ) {}

  async execute(id: string, cancelledBy: string, reason?: string) {
    const order = await this.orderRepository.findById(id)

    if (!order) {
      throw new NotFoundException('Order not found')
    }

    // Não pode cancelar ordem já completada
    if (order.status === ORDER_STATUS.COMPLETED) {
      throw new BadRequestException('Cannot cancel a completed order')
    }

    // Não pode cancelar ordem já cancelada
    if (order.status === ORDER_STATUS.CANCELLED) {
      throw new BadRequestException('Order is already cancelled')
    }

    // Adiciona ao histórico
    const newHistoryEntry: OrderStateHistoryEntry = {
      status: ORDER_STATUS.CANCELLED,
      timestamp: new Date(),
      changedBy: cancelledBy,
      notes: reason || 'Order cancelled'
    }

    const updatedHistory = [...(order.stateHistory || []), newHistoryEntry]

    return this.orderRepository.update(id, {
      status: ORDER_STATUS.CANCELLED,
      stateHistory: updatedHistory,
      cancelledAt: new Date(),
      cancelledBy,
      cancellationReason: reason,
      updatedBy: cancelledBy
    })
  }
}
