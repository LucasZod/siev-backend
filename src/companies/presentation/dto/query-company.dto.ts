import { IsOptional, IsEnum, IsString, Length } from 'class-validator'
import { CompanyStatus, CompanyType } from '../../domain/entities/company.entity'

export class QueryCompanyDto {
  @IsEnum(CompanyStatus)
  @IsOptional()
  status?: CompanyStatus

  @IsEnum(CompanyType)
  @IsOptional()
  type?: CompanyType

  @IsString()
  @IsOptional()
  @Length(14, 14)
  cnpj?: string

  @IsString()
  @IsOptional()
  city?: string

  @IsString()
  @IsOptional()
  @Length(2, 2)
  state?: string
}
