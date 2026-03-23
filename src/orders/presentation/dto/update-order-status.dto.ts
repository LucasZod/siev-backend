import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator'
import { ORDER_STATUS } from '../../domain/entities/order.entity'

export class UpdateOrderStatusDto {
  @IsEnum(ORDER_STATUS)
  @IsNotEmpty()
  status: ORDER_STATUS

  @IsString()
  @IsOptional()
  notes?: string
}
