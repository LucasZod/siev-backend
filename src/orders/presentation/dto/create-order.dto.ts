import { IsString, IsNotEmpty, IsEnum, IsOptional, IsEmail, IsInt, Min, Max, Length } from 'class-validator'
import { Type } from 'class-transformer'
import { ORDER_TYPE } from '../../domain/entities/order.entity'

export class CreateOrderDto {
  @IsString()
  @IsOptional()
  externalRequestId?: string

  @IsString()
  @IsOptional()
  idempotencyKey?: string

  @IsEnum(ORDER_TYPE)
  @IsNotEmpty()
  type: ORDER_TYPE

  @IsString()
  @IsNotEmpty()
  @Length(17, 17)
  chassisNumber: string

  @IsString()
  @IsOptional()
  @Length(11, 11)
  renavam?: string

  @IsString()
  @IsOptional()
  vehicleBrand?: string

  @IsString()
  @IsOptional()
  vehicleModel?: string

  @IsInt()
  @IsOptional()
  @Min(1900)
  @Max(new Date().getFullYear() + 1)
  @Type(() => Number)
  vehicleYear?: number

  @IsString()
  @IsOptional()
  vehicleColor?: string

  @IsString()
  @IsOptional()
  @Length(7, 7)
  currentPlate?: string

  @IsString()
  @IsNotEmpty()
  ownerName: string

  @IsString()
  @IsNotEmpty()
  ownerDocument: string

  @IsEmail()
  @IsOptional()
  ownerEmail?: string

  @IsString()
  @IsOptional()
  ownerPhone?: string
}
