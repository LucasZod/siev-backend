import { IsOptional, IsEnum, IsString, IsDateString } from 'class-validator'
import { ORDER_STATUS, ORDER_TYPE } from '../../domain/entities/order.entity'

export class QueryOrderDto {
  @IsEnum(ORDER_STATUS)
  @IsOptional()
  status?: ORDER_STATUS

  @IsEnum(ORDER_TYPE)
  @IsOptional()
  type?: ORDER_TYPE

  @IsString()
  @IsOptional()
  companyId?: string

  @IsString()
  @IsOptional()
  chassisNumber?: string

  @IsString()
  @IsOptional()
  ownerDocument?: string

  @IsDateString()
  @IsOptional()
  createdAfter?: string

  @IsDateString()
  @IsOptional()
  createdBefore?: string
}
