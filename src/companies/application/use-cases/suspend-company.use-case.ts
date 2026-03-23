import { Injectable, Inject, NotFoundException, BadRequestException } from '@nestjs/common'
import { COMPANY_REPOSITORY, type ICompanyRepository } from '../ports/company.repository.port'
import { CompanyStatus } from '../../domain/entities/company.entity'

@Injectable()
export class SuspendCompanyUseCase {
  constructor(
    @Inject(COMPANY_REPOSITORY)
    private readonly companyRepository: ICompanyRepository
  ) {}

  async execute(id: string, suspendedBy: string) {
    const company = await this.companyRepository.findById(id)

    if (!company) {
      throw new NotFoundException('Company not found')
    }

    if (company.status !== CompanyStatus.ACTIVE) {
      throw new BadRequestException('Only active companies can be suspended')
    }

    return this.companyRepository.update(id, {
      status: CompanyStatus.SUSPENDED,
      suspendedAt: new Date(),
      suspendedBy,
      updatedBy: suspendedBy
    })
  }
}
