import { IsString, IsOptional, IsEmail, IsInt, Min, Length, IsArray, IsDecimal } from 'class-validator'
import { Type } from 'class-transformer'

export class UpdateCompanyDto {
  @IsString()
  @IsOptional()
  legalName?: string

  @IsString()
  @IsOptional()
  tradeName?: string

  @IsString()
  @IsOptional()
  stateRegistration?: string

  @IsString()
  @IsOptional()
  @Length(8, 8)
  postalCode?: string

  @IsString()
  @IsOptional()
  street?: string

  @IsString()
  @IsOptional()
  number?: string

  @IsString()
  @IsOptional()
  complement?: string

  @IsString()
  @IsOptional()
  neighborhood?: string

  @IsString()
  @IsOptional()
  city?: string

  @IsString()
  @IsOptional()
  @Length(2, 2)
  state?: string

  @IsOptional()
  @IsDecimal()
  latitude?: number

  @IsOptional()
  @IsDecimal()
  longitude?: number

  @IsString()
  @IsOptional()
  phone?: string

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
