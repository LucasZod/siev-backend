import { Module } from '@nestjs/common'
import { CompaniesController } from './presentation/controllers/companies.controller'
import { CreateCompanyUseCase } from './application/use-cases/create-company.use-case'
import { GetCompanyUseCase } from './application/use-cases/get-company.use-case'
import { ListCompaniesUseCase } from './application/use-cases/list-companies.use-case'
import { UpdateCompanyUseCase } from './application/use-cases/update-company.use-case'
import { ApproveCompanyUseCase } from './application/use-cases/approve-company.use-case'
import { SuspendCompanyUseCase } from './application/use-cases/suspend-company.use-case'
import { RevokeCompanyUseCase } from './application/use-cases/revoke-company.use-case'
import { CompanyRepository } from './infra/repositories/company.repository'
import { COMPANY_REPOSITORY } from './application/ports/company.repository.port'

@Module({
  controllers: [CompaniesController],
  providers: [
    CreateCompanyUseCase,
    GetCompanyUseCase,
    ListCompaniesUseCase,
    UpdateCompanyUseCase,
    ApproveCompanyUseCase,
    SuspendCompanyUseCase,
    RevokeCompanyUseCase,
    {
      provide: COMPANY_REPOSITORY,
      useClass: CompanyRepository
    }
  ],
  exports: [COMPANY_REPOSITORY]
})
export class CompaniesModule {}
