import type { User } from '../../domain/entities/user.entity'

export const USER_REPOSITORY = Symbol('USER_REPOSITORY')

export interface IUserRepository {
  findById(id: string): Promise<User | null>
  findByEmail(email: string): Promise<User | null>
  create(user: Omit<User, 'id' | 'createdAt' | 'updatedAt'>): Promise<User>
  update(id: string, data: Partial<User>): Promise<User>
  updateLastLogin(id: string): Promise<void>
}
