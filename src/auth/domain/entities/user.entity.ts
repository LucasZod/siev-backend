export enum UserRole {
  ADMIN = 'ADMIN',
  OPERATOR = 'OPERATOR',
  AUDITOR = 'AUDITOR',
  COMPANY_USER = 'COMPANY_USER'
}

export enum UserStatus {
  ACTIVE = 'ACTIVE',
  SUSPENDED = 'SUSPENDED',
  REVOKED = 'REVOKED'
}

export interface User {
  id: string
  email: string
  passwordHash: string
  name: string
  role: UserRole
  status: UserStatus
  companyId?: string
  createdAt: Date
  updatedAt: Date
  createdBy?: string
  updatedBy?: string
  lastLoginAt?: Date
}
