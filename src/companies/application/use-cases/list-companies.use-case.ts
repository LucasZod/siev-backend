import { Injectable, Inject } from '@nestjs/common'
import {
  COMPANY_REPOSITORY,
  type ICompanyRepository,
  type FindAllCompaniesFilters
} from '../ports/company.repository.port'
import { UserRole } from '../../../auth/domain/entities/user.entity'

export interface ListCompaniesUser {
  id: string
  role: UserRole
  companyId?: string
}

@Injectable()
export class ListCompaniesUseCase {
  constructor(
    @Inject(COMPANY_REPOSITORY)
    private readonly companyRepository: ICompanyRepository
  ) {}

  async execute(filters?: FindAllCompaniesFilters, user?: ListCompaniesUser) {
    // Se for COMPANY_USER, força o filtro pelo companyId dele
    if (user && user.role === UserRole.COMPANY_USER && user.companyId) {
      const result = await this.companyRepository.findById(user.companyId)
      return result ? [result] : []
    }

    // ADMIN, OPERATOR, AUDITOR podem listar com filtros normais
    return this.companyRepository.findAll(filters)
  }
}
