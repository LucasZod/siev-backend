import { Module } from '@nestjs/common'
import { JwtModule } from '@nestjs/jwt'
import { PassportModule } from '@nestjs/passport'
import { ConfigService } from '@nestjs/config'
import { APP_GUARD } from '@nestjs/core'

import { AuthController } from './presentation/controllers/auth.controller'
import { UserAuthController } from './presentation/controllers/user-auth.controller'
import { IssueTokenUseCase } from './application/use-cases/issue-token.use-case'
import { LoginUserUseCase } from './application/use-cases/login-user.use-case'
import { RegisterUserUseCase } from './application/use-cases/register-user.use-case'
import { GetCurrentUserUseCase } from './application/use-cases/get-current-user.use-case'
import { JwtStrategy } from './infra/strategies/jwt.strategy'
import { ClientRepository } from './infra/repositories/client.repository'
import { UserRepository } from './infra/repositories/user.repository'
import { CLIENT_REPOSITORY } from './application/ports/client.repository.port'
import { USER_REPOSITORY } from './application/ports/user.repository.port'
import { JwtAuthGuard } from './presentation/guards/jwt-auth.guard'
import { ScopesGuard } from './presentation/guards/scopes.guard'
import { RolesGuard } from './presentation/guards/roles.guard'
import { CompanyOwnershipGuard } from './presentation/guards/company-ownership.guard'

@Module({
  imports: [
    PassportModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get<string>('JWT_SECRET'),
        signOptions: {
          expiresIn: parseInt(configService.get<string>('JWT_EXPIRES_IN', '3600'))
        }
      })
    })
  ],
  controllers: [AuthController, UserAuthController],
  providers: [
    IssueTokenUseCase,
    LoginUserUseCase,
    RegisterUserUseCase,
    GetCurrentUserUseCase,
    JwtStrategy,
    {
      provide: CLIENT_REPOSITORY,
      useClass: ClientRepository
    },
    {
      provide: USER_REPOSITORY,
      useClass: UserRepository
    },
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard
    },
    {
      provide: APP_GUARD,
      useClass: ScopesGuard
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard
    },
    {
      provide: APP_GUARD,
      useClass: CompanyOwnershipGuard
    }
  ],
  exports: [JwtStrategy]
})
export class AuthModule {}
