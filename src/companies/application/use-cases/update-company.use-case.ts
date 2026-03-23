import { Injectable, Inject, NotFoundException } from '@nestjs/common'
import { COMPANY_REPOSITORY, type ICompanyRepository } from '../ports/company.repository.port'
import type { CompanyDocument } from '../../domain/entities/company.entity'

export interface UpdateCompanyDto {
  legalName?: string
  tradeName?: string
  stateRegistration?: string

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

  updatedBy?: string
}

@Injectable()
export class UpdateCompanyUseCase {
  constructor(
    @Inject(COMPANY_REPOSITORY)
    private readonly companyRepository: ICompanyRepository
  ) {}

  async execute(id: string, dto: UpdateCompanyDto) {
    const company = await this.companyRepository.findById(id)

    if (!company) {
      throw new NotFoundException('Company not found')
    }

    return this.companyRepository.update(id, dto)
  }
}
