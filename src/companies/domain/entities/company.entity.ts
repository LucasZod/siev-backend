export enum CompanyStatus {
  PENDING = 'PENDING',
  ACTIVE = 'ACTIVE',
  SUSPENDED = 'SUSPENDED',
  REVOKED = 'REVOKED'
}

export enum CompanyType {
  STAMPER = 'STAMPER',
  SUPPLIER = 'SUPPLIER',
  MANUFACTURER = 'MANUFACTURER'
}

export interface CompanyDocument {
  type: string
  url: string
  hash: string
  uploadedAt: Date
}

export interface Company {
  id: string
  cnpj: string
  legalName: string
  tradeName?: string
  stateRegistration?: string
  type: CompanyType
  status: CompanyStatus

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

  clientId?: string

  createdAt: Date
  updatedAt: Date
  createdBy?: string
  updatedBy?: string

  approvedAt?: Date
  approvedBy?: string
  suspendedAt?: Date
  suspendedBy?: string
  revokedAt?: Date
  revokedBy?: string
}
