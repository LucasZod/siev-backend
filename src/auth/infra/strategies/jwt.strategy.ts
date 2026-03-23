import { Injectable } from '@nestjs/common'
import { PassportStrategy } from '@nestjs/passport'
import { ExtractJwt, Strategy } from 'passport-jwt'
import { ConfigService } from '@nestjs/config'
import { CLIENT_TYPE } from 'src/auth/domain/entities/client.entity'

export interface JwtPayload {
  sub: string
  type: string
  clientId?: string
  scopes?: string[]
  email?: string
  role?: string
  companyId?: string
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly configService: ConfigService) {
    const secret = configService.get<string>('JWT_SECRET')
    if (!secret) {
      throw new Error('JWT_SECRET is not configured')
    }

    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: secret
    })
  }

  async validate(payload: JwtPayload) {
    const isClientType = [CLIENT_TYPE.ADMIN, CLIENT_TYPE.GOVERNMENT].includes(payload.type as CLIENT_TYPE)
    const isUserType = payload.type === 'user'

    if (isClientType) {
      return {
        id: payload.sub,
        clientId: payload.clientId,
        type: payload.type,
        scopes: payload.scopes
      }
    }

    if (isUserType) {
      return {
        id: payload.sub,
        email: payload.email,
        role: payload.role,
        companyId: payload.companyId,
        type: payload.type
      }
    }

    return {
      id: payload.sub,
      type: payload.type
    }
  }
}
