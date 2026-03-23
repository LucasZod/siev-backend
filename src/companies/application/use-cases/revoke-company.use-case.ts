import { Injectable, Inject, NotFoundException, BadRequestException } from '@nestjs/common'
import { COMPANY_REPOSITORY, type ICompanyRepository } from '../ports/company.repository.port'
import { CompanyStatus } from '../../domain/entities/company.entity'

@Injectable()
export class RevokeCompanyUseCase {
  constructor(
    @Inject(COMPANY_REPOSITORY)
    private readonly companyRepository: ICompanyRepository
  ) {}

  async execute(id: string, revokedBy: string) {
    const company = await this.companyRepository.findById(id)

    if (!company) {
      throw new NotFoundException('Company not found')
    }

    if (company.status === CompanyStatus.REVOKED) {
      throw new BadRequestException('Company is already revoked')
    }

    return this.companyRepository.update(id, {
      status: CompanyStatus.REVOKED,
      revokedAt: new Date(),
      revokedBy,
      updatedBy: revokedBy
    })
  }
}
