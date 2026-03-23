import { Injectable, Inject, NotFoundException, BadRequestException } from '@nestjs/common'
import { ORDER_REPOSITORY, type IOrderRepository } from '../ports/order.repository.port'
import { ORDER_STATUS, type OrderStateHistoryEntry } from '../../domain/entities/order.entity'

@Injectable()
export class UpdateOrderStatusUseCase {
  constructor(
    @Inject(ORDER_REPOSITORY)
    private readonly orderRepository: IOrderRepository
  ) {}

  async execute(id: string, newStatus: ORDER_STATUS, changedBy?: string, notes?: string) {
    const order = await this.orderRepository.findById(id)

    if (!order) {
      throw new NotFoundException('Order not found')
    }

    // Valida transição de estado
    this.validateStatusTransition(order.status, newStatus)

    // Adiciona ao histórico
    const newHistoryEntry: OrderStateHistoryEntry = {
      status: newStatus,
      timestamp: new Date(),
      changedBy,
      notes
    }

    const updatedHistory = [...(order.stateHistory || []), newHistoryEntry]

    return this.orderRepository.update(id, {
      status: newStatus,
      stateHistory: updatedHistory,
      updatedBy: changedBy
    })
  }

  private validateStatusTransition(currentStatus: ORDER_STATUS, newStatus: ORDER_STATUS): void {
    const allowedTransitions: Record<ORDER_STATUS, ORDER_STATUS[]> = {
      [ORDER_STATUS.PENDING]: [ORDER_STATUS.ASSIGNED, ORDER_STATUS.CANCELLED],
      [ORDER_STATUS.ASSIGNED]: [ORDER_STATUS.IN_PROGRESS, ORDER_STATUS.CANCELLED],
      [ORDER_STATUS.IN_PROGRESS]: [ORDER_STATUS.AWAITING_PAYMENT, ORDER_STATUS.CANCELLED],
      [ORDER_STATUS.AWAITING_PAYMENT]: [ORDER_STATUS.PAID, ORDER_STATUS.CANCELLED],
      [ORDER_STATUS.PAID]: [ORDER_STATUS.VALIDATING],
      [ORDER_STATUS.VALIDATING]: [ORDER_STATUS.VALIDATION_FAILED, ORDER_STATUS.COMPLETED],
      [ORDER_STATUS.VALIDATION_FAILED]: [ORDER_STATUS.VALIDATING, ORDER_STATUS.CANCELLED],
      [ORDER_STATUS.COMPLETED]: [],
      [ORDER_STATUS.CANCELLED]: []
    }

    const allowed = allowedTransitions[currentStatus] || []

    if (!allowed.includes(newStatus)) {
      throw new BadRequestException(`Invalid status transition from ${currentStatus} to ${newStatus}`)
    }
  }
}
