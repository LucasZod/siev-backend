import type { Company, CompanyStatus, CompanyType } from '../../domain/entities/company.entity'

export const COMPANY_REPOSITORY = Symbol('COMPANY_REPOSITORY')

export interface FindAllCompaniesFilters {
  status?: CompanyStatus
  type?: CompanyType
  cnpj?: string
  city?: string
  state?: string
}

export interface ICompanyRepository {
  findById(id: string): Promise<Company | null>
  findByCnpj(cnpj: string): Promise<Company | null>
  findAll(filters?: FindAllCompaniesFilters): Promise<Company[]>
  create(data: Omit<Company, 'id' | 'createdAt' | 'updatedAt'>): Promise<Company>
  update(id: string, data: Partial<Company>): Promise<Company>
  delete(id: string): Promise<void>
}
