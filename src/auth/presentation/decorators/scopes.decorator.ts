import { SetMetadata } from '@nestjs/common'

export const SCOPES_KEY = 'scopes'
export enum SCOPES_VALUES {
  CREATE = 'orders:create',
  READ = 'orders:read',
  UPDATE = 'orders:update',
  DELETE = 'orders:delete'
}

export const Scopes = (...scopes: SCOPES_VALUES[]) => SetMetadata(SCOPES_KEY, scopes)
