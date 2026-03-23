import { Injectable, Inject, NotFoundException, BadRequestException } from '@nestjs/common'
import { COMPANY_REPOSITORY, type ICompanyRepository } from '../ports/company.repository.port'
import { CompanyStatus } from '../../domain/entities/company.entity'

@Injectable()
export class ApproveCompanyUseCase {
  constructor(
    @Inject(COMPANY_REPOSITORY)
    private readonly companyRepository: ICompanyRepository
  ) {}

  async execute(id: string, approvedBy: string) {
    const company = await this.companyRepository.findById(id)

    if (!company) {
      throw new NotFoundException('Company not found')
    }

    if (company.status !== CompanyStatus.PENDING) {
      throw new BadRequestException('Only pending companies can be approved')
    }

    return this.companyRepository.update(id, {
      status: CompanyStatus.ACTIVE,
      approvedAt: new Date(),
      approvedBy,
      updatedBy: approvedBy
    })
  }
}
