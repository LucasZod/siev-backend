import { Injectable, Inject, ConflictException } from '@nestjs/common'
import { COMPANY_REPOSITORY, type ICompanyRepository } from '../ports/company.repository.port'
import { CompanyStatus, CompanyType, type CompanyDocument } from '../../domain/entities/company.entity'

export interface CreateCompanyDto {
  cnpj: string
  legalName: string
  tradeName?: string
  stateRegistration?: string
  type: CompanyType

  postalCode?: string
  street?: string
  number?: string
  complement?: string
  neighborhood?: string
  city?: string
  state?: string

  latitude?: number
  longitude?: number

  phone?: string
  email?: string
  responsiblePerson?: string

  weight?: number
  documents?: CompanyDocument[]

  createdBy?: string
}

@Injectable()
export class CreateCompanyUseCase {
  constructor(
    @Inject(COMPANY_REPOSITORY)
    private readonly companyRepository: ICompanyRepository
  ) {}

  async execute(dto: CreateCompanyDto) {
    await this.validateUniqueCnpj(dto.cnpj)

    const company = await this.companyRepository.create({
      ...dto,
      status: CompanyStatus.PENDING
    })

    return company
  }

  private async validateUniqueCnpj(cnpj: string): Promise<void> {
    const existingCompany = await this.companyRepository.findByCnpj(cnpj)

    if (existingCompany) {
      throw new ConflictException('CNPJ already registered')
    }
  }
}
