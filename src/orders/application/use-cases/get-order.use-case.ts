import { Injectable, Inject, NotFoundException } from '@nestjs/common'
import { ORDER_REPOSITORY, type IOrderRepository } from '../ports/order.repository.port'

@Injectable()
export class GetOrderUseCase {
  constructor(
    @Inject(ORDER_REPOSITORY)
    private readonly orderRepository: IOrderRepository
  ) {}

  async execute(id: string) {
    const order = await this.orderRepository.findById(id)

    if (!order) {
      throw new NotFoundException('Order not found')
    }

    return order
  }
}
