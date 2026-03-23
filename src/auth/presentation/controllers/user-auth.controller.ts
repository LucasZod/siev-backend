import { Controller, Post, Get, Body, UseGuards } from '@nestjs/common'
import { LoginUserUseCase } from '../../application/use-cases/login-user.use-case'
import { RegisterUserUseCase } from '../../application/use-cases/register-user.use-case'
import { GetCurrentUserUseCase } from '../../application/use-cases/get-current-user.use-case'
import { LoginUserDto } from '../dto/login-user.dto'
import { RegisterUserDto } from '../dto/register-user.dto'
import { Public } from '../decorators/public.decorator'
import { Roles } from '../decorators/roles.decorator'
import { CurrentUser } from '../decorators/current-user.decorator'
import { UserRole } from '../../domain/entities/user.entity'

@Controller('auth/users')
export class UserAuthController {
  constructor(
    private readonly loginUserUseCase: LoginUserUseCase,
    private readonly registerUserUseCase: RegisterUserUseCase,
    private readonly getCurrentUserUseCase: GetCurrentUserUseCase
  ) {}

  @Public()
  @Post('login')
  async login(@Body() loginDto: LoginUserDto) {
    return this.loginUserUseCase.execute(loginDto)
  }

  @Post('register')
  @Roles(UserRole.ADMIN)
  async register(@Body() registerDto: RegisterUserDto, @CurrentUser() currentUser: { id: string }) {
    return this.registerUserUseCase.execute({
      ...registerDto,
      createdBy: currentUser.id
    })
  }

  @Get('me')
  async me(@CurrentUser() currentUser: { id: string }) {
    return this.getCurrentUserUseCase.execute(currentUser.id)
  }
}
