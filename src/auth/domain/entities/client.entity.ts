export enum CLIENT_STATUS {
  ACTIVE = 'ACTIVE',
  SUSPENDED = 'SUSPENDED',
  REVOKED = 'REVOKED'
}

export enum CLIENT_TYPE {
  GOVERNMENT = 'GOVERNMENT',
  CREDENTIALED = 'CREDENTIALED',
  ADMIN = 'ADMIN'
}

export interface Client {
  id: string
  clientId: string
  secretHash: string
  name: string
  description?: string
  type: CLIENT_TYPE
  status: CLIENT_STATUS
  scopes: string[]
  createdAt: Date
  updatedAt: Date
  createdBy?: string
  updatedBy?: string
  lastUsedAt?: Date
}
