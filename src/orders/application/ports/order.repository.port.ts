import type { Order, ORDER_STATUS, ORDER_TYPE } from '../../domain/entities/order.entity'

export const ORDER_REPOSITORY = Symbol('ORDER_REPOSITORY')

export interface FindAllOrdersFilters {
  status?: ORDER_STATUS
  type?: ORDER_TYPE
  companyId?: string
  chassisNumber?: string
  ownerDocument?: string
  createdAfter?: Date
  createdBefore?: Date
}

export interface IOrderRepository {
  findById(id: string): Promise<Order | null>
  findByExternalRequestId(externalRequestId: string): Promise<Order | null>
  findByIdempotencyKey(idempotencyKey: string): Promise<Order | null>
  findByDedupKey(dedupKey: string): Promise<Order | null>
  findAll(filters?: FindAllOrdersFilters): Promise<Order[]>
  create(data: Omit<Order, 'id' | 'createdAt' | 'updatedAt'>): Promise<Order>
  update(id: string, data: Partial<Order>): Promise<Order>
  delete(id: string): Promise<void>
}
