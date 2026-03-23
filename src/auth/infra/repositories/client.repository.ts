import { Injectable } from '@nestjs/common'
import { PrismaService } from '../../../shared/prisma/prisma.service'
import { IClientRepository } from '../../application/ports/client.repository.port'
import { Client, CLIENT_STATUS, CLIENT_TYPE } from '../../domain/entities/client.entity'

@Injectable()
export class ClientRepository implements IClientRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByClientId(clientId: string): Promise<Client | null> {
    const client = await this.prisma.client.findUnique({
      where: { clientId }
    })

    if (!client) return null

    return {
      id: client.id,
      clientId: client.clientId,
      secretHash: client.secretHash,
      name: client.name,
      description: client.description || undefined,
      type: client.type as CLIENT_TYPE,
      status: client.status as CLIENT_STATUS,
      scopes: client.scopes,
      createdAt: client.createdAt,
      updatedAt: client.updatedAt,
      createdBy: client.createdBy || undefined,
      updatedBy: client.updatedBy || undefined,
      lastUsedAt: client.lastUsedAt || undefined
    }
  }

  async updateLastUsedAt(id: string): Promise<void> {
    await this.prisma.client.update({
      where: { id },
      data: { lastUsedAt: new Date() }
    })
  }
}
