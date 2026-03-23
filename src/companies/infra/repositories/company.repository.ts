import { Injectable } from '@nestjs/common'
import { PrismaService } from '../../../shared/prisma/prisma.service'
import { Company, CompanyStatus, CompanyType, type CompanyDocument } from '../../domain/entities/company.entity'
import { FindAllCompaniesFilters, ICompanyRepository } from 'src/companies/application/ports/company.repository.port'

@Injectable()
export class CompanyRepository implements ICompanyRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string): Promise<Company | null> {
    const company = await this.prisma.company.findUnique({
      where: { id }
    })

    return company ? this.toDomain(company) : null
  }

  async findByCnpj(cnpj: string): Promise<Company | null> {
    const company = await this.prisma.company.findUnique({
      where: { cnpj }
    })

    return company ? this.toDomain(company) : null
  }

  async findAll(filters?: FindAllCompaniesFilters): Promise<Company[]> {
    const companies = await this.prisma.company.findMany({
      where: {
        status: filters?.status,
        type: filters?.type,
        cnpj: filters?.cnpj,
        city: filters?.city,
        state: filters?.state
      },
      orderBy: {
        createdAt: 'desc'
      }
    })

    return companies.map(this.toDomain)
  }

  async create(data: Omit<Company, 'id' | 'createdAt' | 'updatedAt'>): Promise<Company> {
    const company = await this.prisma.company.create({
      data: {
        cnpj: data.cnpj,
        legalName: data.legalName,
        tradeName: data.tradeName,
        stateRegistration: data.stateRegistration,
        type: data.type,
        status: data.status,
        postalCode: data.postalCode,
        street: data.street,
        number: data.number,
        complement: data.complement,
        neighborhood: data.neighborhood,
        city: data.city,
        state: data.state,
        latitude: data.latitude,
        longitude: data.longitude,
        phone: data.phone,
        email: data.email,
        responsiblePerson: data.responsiblePerson,
        weight: data.weight,
        documents: data.documents as any,
        clientId: data.clientId,
        createdBy: data.createdBy,
        updatedBy: data.updatedBy,
        approvedAt: data.approvedAt,
        approvedBy: data.approvedBy,
        suspendedAt: data.suspendedAt,
        suspendedBy: data.suspendedBy,
        revokedAt: data.revokedAt,
        revokedBy: data.revokedBy
      }
    })

    return this.toDomain(company)
  }

  async update(id: string, data: Partial<Company>): Promise<Company> {
    const company = await this.prisma.company.update({
      where: { id },
      data: {
        legalName: data.legalName,
        tradeName: data.tradeName,
        stateRegistration: data.stateRegistration,
        status: data.status,
        postalCode: data.postalCode,
        street: data.street,
        number: data.number,
        complement: data.complement,
        neighborhood: data.neighborhood,
        city: data.city,
        state: data.state,
        latitude: data.latitude,
        longitude: data.longitude,
        phone: data.phone,
        email: data.email,
        responsiblePerson: data.responsiblePerson,
        weight: data.weight,
        documents: data.documents as any,
        updatedBy: data.updatedBy,
        approvedAt: data.approvedAt,
        approvedBy: data.approvedBy,
        suspendedAt: data.suspendedAt,
        suspendedBy: data.suspendedBy,
        revokedAt: data.revokedAt,
        revokedBy: data.revokedBy
      }
    })

    return this.toDomain(company)
  }

  async delete(id: string): Promise<void> {
    await this.prisma.company.delete({
      where: { id }
    })
  }

  private toDomain(company: any): Company {
    return {
      id: company.id,
      cnpj: company.cnpj,
      legalName: company.legalName,
      tradeName: company.tradeName ?? undefined,
      stateRegistration: company.stateRegistration ?? undefined,
      type: company.type as CompanyType,
      status: company.status as CompanyStatus,
      postalCode: company.postalCode ?? undefined,
      street: company.street ?? undefined,
      number: company.number ?? undefined,
      complement: company.complement ?? undefined,
      neighborhood: company.neighborhood ?? undefined,
      city: company.city ?? undefined,
      state: company.state ?? undefined,
      latitude: company.latitude ?? undefined,
      longitude: company.longitude ?? undefined,
      phone: company.phone ?? undefined,
      email: company.email ?? undefined,
      responsiblePerson: company.responsiblePerson ?? undefined,
      weight: company.weight ?? undefined,
      documents: (company.documents as CompanyDocument[]) ?? undefined,
      clientId: company.clientId ?? undefined,
      createdAt: company.createdAt,
      updatedAt: company.updatedAt,
      createdBy: company.createdBy ?? undefined,
      updatedBy: company.updatedBy ?? undefined,
      approvedAt: company.approvedAt ?? undefined,
      approvedBy: company.approvedBy ?? undefined,
      suspendedAt: company.suspendedAt ?? undefined,
      suspendedBy: company.suspendedBy ?? undefined,
      revokedAt: company.revokedAt ?? undefined,
      revokedBy: company.revokedBy ?? undefined
    }
  }
}
