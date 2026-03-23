import { Controller, Get, Post, Put, Patch, Body, Param, Query } from '@nestjs/common'
import { Roles } from '../../../auth/presentation/decorators/roles.decorator'
import { CurrentUser } from '../../../auth/presentation/decorators/current-user.decorator'
import { SkipCompanyOwnership } from '../../../auth/presentation/decorators/skip-company-ownership.decorator'
import { UserRole } from '../../../auth/domain/entities/user.entity'
import { CreateCompanyUseCase } from '../../application/use-cases/create-company.use-case'
import { GetCompanyUseCase } from '../../application/use-cases/get-company.use-case'
import { ListCompaniesUseCase } from '../../application/use-cases/list-companies.use-case'
import { UpdateCompanyUseCase } from '../../application/use-cases/update-company.use-case'
import { ApproveCompanyUseCase } from '../../application/use-cases/approve-company.use-case'
import { SuspendCompanyUseCase } from '../../application/use-cases/suspend-company.use-case'
import { RevokeCompanyUseCase } from '../../application/use-cases/revoke-company.use-case'
import { CreateCompanyDto } from '../dto/create-company.dto'
import { UpdateCompanyDto } from '../dto/update-company.dto'
import { QueryCompanyDto } from '../dto/query-company.dto'

@Controller('companies')
export class CompaniesController {
  constructor(
    private readonly createCompanyUseCase: CreateCompanyUseCase,
    private readonly getCompanyUseCase: GetCompanyUseCase,
    private readonly listCompaniesUseCase: ListCompaniesUseCase,
    private readonly updateCompanyUseCase: UpdateCompanyUseCase,
    private readonly approveCompanyUseCase: ApproveCompanyUseCase,
    private readonly suspendCompanyUseCase: SuspendCompanyUseCase,
    private readonly revokeCompanyUseCase: RevokeCompanyUseCase
  ) {}

  @Post()
  @Roles(UserRole.ADMIN, UserRole.OPERATOR)
  @SkipCompanyOwnership()
  async create(@Body() createDto: CreateCompanyDto, @CurrentUser() user: { id: string }) {
    return this.createCompanyUseCase.execute({
      ...createDto,
      createdBy: user.id
    })
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.OPERATOR, UserRole.AUDITOR, UserRole.COMPANY_USER)
  async list(@Query() query: QueryCompanyDto, @CurrentUser() user: { id: string; role: UserRole; companyId?: string }) {
    return this.listCompaniesUseCase.execute(query, user)
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.OPERATOR, UserRole.AUDITOR, UserRole.COMPANY_USER)
  async get(@Param('id') id: string) {
    return this.getCompanyUseCase.execute(id)
  }

  @Put(':id')
  @Roles(UserRole.ADMIN, UserRole.OPERATOR, UserRole.COMPANY_USER)
  async update(@Param('id') id: string, @Body() updateDto: UpdateCompanyDto, @CurrentUser() user: { id: string }) {
    return this.updateCompanyUseCase.execute(id, {
      ...updateDto,
      updatedBy: user.id
    })
  }

  @Patch(':id/approve')
  @Roles(UserRole.ADMIN)
  @SkipCompanyOwnership()
  async approve(@Param('id') id: string, @CurrentUser() user: { id: string }) {
    return this.approveCompanyUseCase.execute(id, user.id)
  }

  @Patch(':id/suspend')
  @Roles(UserRole.ADMIN)
  @SkipCompanyOwnership()
  async suspend(@Param('id') id: string, @CurrentUser() user: { id: string }) {
    return this.suspendCompanyUseCase.execute(id, user.id)
  }

  @Patch(':id/revoke')
  @Roles(UserRole.ADMIN)
  @SkipCompanyOwnership()
  async revoke(@Param('id') id: string, @CurrentUser() user: { id: string }) {
    return this.revokeCompanyUseCase.execute(id, user.id)
  }
}
