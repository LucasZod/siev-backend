import {
  IsString,
  IsNotEmpty,
  IsEnum,
  IsOptional,
  IsEmail,
  IsInt,
  Min,
  Length,
  IsArray,
  IsDecimal
} from 'class-validator'
import { Type } from 'class-transformer'
import { CompanyType } from '../../domain/entities/company.entity'

export class CreateCompanyDto {
  @IsString()
  @IsNotEmpty()
  @Length(14, 14)
  cnpj: string

  @IsString()
  @IsNotEmpty()
  legalName: string

  @IsString()
  @IsNotEmpty()
  tradeName: string

  @IsString()
  @IsNotEmpty()
  stateRegistration: string

  @IsEnum(CompanyType)
  @IsNotEmpty()
  type: CompanyType

  @IsString()
  @IsNotEmpty()
  @Length(8, 8)
  postalCode: string

  @IsString()
  @IsNotEmpty()
  street: string

  @IsString()
  @IsNotEmpty()
  number: string

  @IsString()
  @IsNotEmpty()
  complement: string

  @IsString()
  @IsNotEmpty()
  neighborhood: string

  @IsString()
  @IsNotEmpty()
  city: string

  @IsString()
  @IsNotEmpty()
  @Length(2, 2)
  state: string

  @IsNotEmpty()
  @IsDecimal()
  latitude: number

  @IsNotEmpty()
  @IsDecimal()
  longitude: number

  @IsString()
  @IsNotEmpty()
  phone: string

  @IsEmail()
  @IsOptional()
  email?: string

  @IsString()
  @IsOptional()
  responsiblePerson?: string

  @IsInt()
  @IsOptional()
  @Min(1)
  @Type(() => Number)
  weight?: number

  @IsArray()
  @IsOptional()
  documents?: Array<{
    type: string
    url: string
    hash: string
    uploadedAt: Date
  }>
}
