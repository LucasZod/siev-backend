import { Injectable, Inject, NotFoundException } from '@nestjs/common'
import { COMPANY_REPOSITORY, type ICompanyRepository } from '../ports/company.repository.port'

@Injectable()
export class GetCompanyUseCase {
  constructor(
    @Inject(COMPANY_REPOSITORY)
    private readonly companyRepository: ICompanyRepository
  ) {}

  async execute(id: string) {
    const company = await this.companyRepository.findById(id)

    if (!company) {
      throw new NotFoundException('Company not found')
    }

    return company
  }
}
