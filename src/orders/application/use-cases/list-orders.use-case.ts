import { Injectable, Inject } from '@nestjs/common'
import { ORDER_REPOSITORY, type IOrderRepository, type FindAllOrdersFilters } from '../ports/order.repository.port'
import { UserRole } from '../../../auth/domain/entities/user.entity'

export interface ListOrdersUser {
  id: string
  role: UserRole
  companyId?: string
}

@Injectable()
export class ListOrdersUseCase {
  constructor(
    @Inject(ORDER_REPOSITORY)
    private readonly orderRepository: IOrderRepository
  ) {}

  async execute(filters?: FindAllOrdersFilters, user?: ListOrdersUser) {
    // Se for COMPANY_USER, força o filtro pelo companyId dele
    if (user && user.role === UserRole.COMPANY_USER && user.companyId) {
      const forcedFilters = {
        ...filters,
        companyId: user.companyId
      }
      return this.orderRepository.findAll(forcedFilters)
    }

    // ADMIN, OPERATOR, AUDITOR podem listar com filtros normais
    return this.orderRepository.findAll(filters)
  }
}
