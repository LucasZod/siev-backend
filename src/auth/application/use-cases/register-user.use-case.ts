import { Injectable, Inject, ConflictException } from '@nestjs/common'
import * as bcrypt from 'bcrypt'
import { USER_REPOSITORY, type IUserRepository } from '../ports/user.repository.port'
import { UserRole, UserStatus } from '../../domain/entities/user.entity'

export interface RegisterUserDto {
  email: string
  password: string
  name: string
  role: UserRole
  companyId?: string
  createdBy?: string
}

export interface RegisterUserResponse {
  id: string
  email: string
  name: string
  role: UserRole
  status: UserStatus
  createdAt: Date
}

@Injectable()
export class RegisterUserUseCase {
  constructor(
    @Inject(USER_REPOSITORY)
    private readonly userRepository: IUserRepository
  ) {}

  async execute(dto: RegisterUserDto): Promise<RegisterUserResponse> {
    await this.validateUniqueEmail(dto.email)
    const passwordHash = await this.hashPassword(dto.password)

    const user = await this.userRepository.create({
      email: dto.email,
      passwordHash,
      name: dto.name,
      role: dto.role,
      status: UserStatus.ACTIVE,
      companyId: dto.companyId,
      createdBy: dto.createdBy
    })

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      status: user.status,
      createdAt: user.createdAt
    }
  }

  private async validateUniqueEmail(email: string): Promise<void> {
    const existingUser = await this.userRepository.findByEmail(email)
    if (existingUser) throw new ConflictException('Email already in use')
  }

  private async hashPassword(password: string): Promise<string> {
    const saltRounds = 10
    return await bcrypt.hash(password, saltRounds)
  }
}
