import { IsEmail, IsEnum, IsNotEmpty, IsString, MinLength, IsOptional, IsUUID } from 'class-validator'
import { UserRole } from '../../domain/entities/user.entity'

export class RegisterUserDto {
  @IsEmail()
  @IsNotEmpty()
  email: string

  @IsString()
  @IsNotEmpty()
  @MinLength(6)
  password: string

  @IsString()
  @IsNotEmpty()
  name: string

  @IsEnum(UserRole)
  @IsNotEmpty()
  role: UserRole

  @IsUUID()
  companyId: string
}
