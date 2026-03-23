import { Injectable } from '@nestjs/common'
import { PrismaService } from '../../../shared/prisma/prisma.service'
import type { IUserRepository } from '../../application/ports/user.repository.port'
import type { User } from '../../domain/entities/user.entity'
import { UserRole, UserStatus } from '../../domain/entities/user.entity'

@Injectable()
export class UserRepository implements IUserRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string): Promise<User | null> {
    const user = await this.prisma.user.findUnique({
      where: { id }
    })

    return user ? this.toDomain(user) : null
  }

  async findByEmail(email: string): Promise<User | null> {
    const user = await this.prisma.user.findUnique({
      where: { email }
    })

    return user ? this.toDomain(user) : null
  }

  async create(data: Omit<User, 'id' | 'createdAt' | 'updatedAt'>): Promise<User> {
    const user = await this.prisma.user.create({
      data: {
        email: data.email,
        passwordHash: data.passwordHash,
        name: data.name,
        role: data.role,
        status: data.status,
        companyId: data.companyId,
        createdBy: data.createdBy,
        updatedBy: data.updatedBy,
        lastLoginAt: data.lastLoginAt
      }
    })

    return this.toDomain(user)
  }

  async update(id: string, data: Partial<User>): Promise<User> {
    const user = await this.prisma.user.update({
      where: { id },
      data: {
        email: data.email,
        passwordHash: data.passwordHash,
        name: data.name,
        role: data.role,
        status: data.status,
        companyId: data.companyId,
        updatedBy: data.updatedBy,
        lastLoginAt: data.lastLoginAt
      }
    })

    return this.toDomain(user)
  }

  async updateLastLogin(id: string): Promise<void> {
    await this.prisma.user.update({
      where: { id },
      data: {
        lastLoginAt: new Date()
      }
    })
  }

  private toDomain(user: any): User {
    return {
      id: user.id,
      email: user.email,
      passwordHash: user.passwordHash,
      name: user.name,
      role: user.role as UserRole,
      status: user.status as UserStatus,
      companyId: user.companyId ?? undefined,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      createdBy: user.createdBy ?? undefined,
      updatedBy: user.updatedBy ?? undefined,
      lastLoginAt: user.lastLoginAt ?? undefined
    }
  }
}
