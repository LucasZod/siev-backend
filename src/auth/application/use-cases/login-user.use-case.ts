import { Injectable, Inject, UnauthorizedException } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { ConfigService } from '@nestjs/config'
import * as bcrypt from 'bcrypt'
import { USER_REPOSITORY } from '../ports/user.repository.port'
import type { IUserRepository } from '../ports/user.repository.port'
import { UserStatus } from '../../domain/entities/user.entity'

export interface LoginUserDto {
  email: string
  password: string
}

export interface LoginUserResponse {
  accessToken: string
  expiresIn: number
  tokenType: string
  user: {
    id: string
    email: string
    name: string
    role: string
  }
}

@Injectable()
export class LoginUserUseCase {
  constructor(
    @Inject(USER_REPOSITORY)
    private readonly userRepository: IUserRepository,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService
  ) {}

  async execute(dto: LoginUserDto): Promise<LoginUserResponse> {
    const user = await this.validateUser(dto.email, dto.password)
    const token = await this.generateToken(user.id, user.email, user.role, user.companyId)
    await this.userRepository.updateLastLogin(user.id)

    return {
      accessToken: token.accessToken,
      expiresIn: token.expiresIn,
      tokenType: 'Bearer',
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role
      }
    }
  }

  private async validateUser(email: string, password: string) {
    const user = await this.userRepository.findByEmail(email)
    if (!user) throw new UnauthorizedException('Invalid credentials')
    if (user.status !== UserStatus.ACTIVE) throw new UnauthorizedException(`User is ${user.status.toLowerCase()}`)

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash)
    if (!isPasswordValid) throw new UnauthorizedException('Invalid credentials')

    return user
  }

  private async generateToken(userId: string, email: string, role: string, companyId?: string) {
    const expiresIn = parseInt(this.configService.get<string>('JWT_EXPIRES_IN') || '3600')
    const payload = { sub: userId, email, role, companyId, type: 'user' }
    const accessToken = await this.jwtService.signAsync(payload, { expiresIn })
    return { accessToken, expiresIn }
  }
}
