import { Client } from '../../domain/entities/client.entity'

export interface IClientRepository {
  findByClientId(clientId: string): Promise<Client | null>
  updateLastUsedAt(id: string): Promise<void>
}

export const CLIENT_REPOSITORY = Symbol('CLIENT_REPOSITORY')
