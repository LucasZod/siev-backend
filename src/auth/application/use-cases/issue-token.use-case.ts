import { Injectable, Inject, UnauthorizedException } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { ConfigService } from '@nestjs/config'
import * as bcrypt from 'bcrypt'
import type { IClientRepository } from '../ports/client.repository.port'
import { CLIENT_REPOSITORY } from '../ports/client.repository.port'
import { CLIENT_STATUS } from '../../domain/entities/client.entity'
import { LoggerService } from '../../../shared/logger/logger.service'

export interface IssueTokenInput {
  clientId: string
  clientSecret: string
}

export interface IssueTokenOutput {
  accessToken: string
  tokenType: string
  expiresIn: number
  scope: string
}

@Injectable()
export class IssueTokenUseCase {
  constructor(
    @Inject(CLIENT_REPOSITORY)
    private readonly clientRepository: IClientRepository,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly logger: LoggerService
  ) {
    this.logger.setContext(IssueTokenUseCase.name)
  }

  async execute(input: IssueTokenInput): Promise<IssueTokenOutput> {
    const client = await this.validateClient(input.clientId, input.clientSecret)
    const token = await this.generateToken(client)
    await this.updateLastUsed(client.id)

    this.logger.log('Token issued successfully', {
      clientId: input.clientId,
      clientType: client.type
    })

    return token
  }

  private async validateClient(clientId: string, clientSecret: string) {
    const client = await this.clientRepository.findByClientId(clientId)

    if (!client) {
      this.logger.warn('Client not found', { clientId })
      throw new UnauthorizedException('Invalid client credentials')
    }

    if (client.status !== CLIENT_STATUS.ACTIVE) {
      this.logger.warn('Client is not active', {
        clientId,
        status: client.status
      })
      throw new UnauthorizedException('Client is not active')
    }

    const isValidSecret = await bcrypt.compare(clientSecret, client.secretHash)

    if (!isValidSecret) {
      this.logger.warn('Invalid client secret', { clientId })
      throw new UnauthorizedException('Invalid client credentials')
    }

    return client
  }

  private async generateToken(client: any): Promise<IssueTokenOutput> {
    const expiresIn = parseInt(this.configService.get<string>('JWT_EXPIRES_IN', '3600'))

    const payload = {
      sub: client.id,
      clientId: client.clientId,
      type: client.type,
      scopes: client.scopes
    }

    const accessToken = await this.jwtService.signAsync(payload, {
      expiresIn
    })

    return {
      accessToken,
      tokenType: 'Bearer',
      expiresIn,
      scope: client.scopes.join(' ')
    }
  }

  private async updateLastUsed(clientId: string): Promise<void> {
    try {
      await this.clientRepository.updateLastUsedAt(clientId)
    } catch (error) {
      this.logger.error('Failed to update last used at', error.stack, {
        clientId
      })
    }
  }
}
