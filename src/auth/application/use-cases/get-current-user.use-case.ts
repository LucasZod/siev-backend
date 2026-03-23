import { Injectable, Inject, NotFoundException } from '@nestjs/common'
import type { IUserRepository } from '../ports/user.repository.port'
import { USER_REPOSITORY } from '../ports/user.repository.port'
import type { UserRole, UserStatus } from '../../domain/entities/user.entity'

export interface GetCurrentUserResponse {
  id: string
  email: string
  name: string
  role: UserRole
  status: UserStatus
  createdAt: Date
  lastLoginAt?: Date
}

@Injectable()
export class GetCurrentUserUseCase {
  constructor(
    @Inject(USER_REPOSITORY)
    private readonly userRepository: IUserRepository
  ) {}

  async execute(userId: string): Promise<GetCurrentUserResponse> {
    const user = await this.userRepository.findById(userId)

    if (!user) throw new NotFoundException('User not found')

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      status: user.status,
      createdAt: user.createdAt,
      lastLoginAt: user.lastLoginAt
    }
  }
}
