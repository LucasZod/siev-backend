import { Injectable } from '@nestjs/common'
import { createHash } from 'crypto'
import { RedisService } from '../redis/redis.service'

export type IdemScope = 'CREATE_ORDER' | 'CREATE_PAYMENT' | 'PAYMENT_WEBHOOK'

export interface IdemRecord {
  status: 'IN_PROGRESS' | 'COMPLETED'
  responseJson?: string
  requestHash: string
}

@Injectable()
export class IdempotencyService {
  constructor(private readonly redisService: RedisService) {}

  private buildKey(scope: IdemScope, key: string): string {
    return `idem:${scope}:${key}`
  }

  hashRequest(body: any): string {
    // Canonical JSON: stringify de forma estável
    const canonical = JSON.stringify(body, Object.keys(body).sort())
    return createHash('sha256').update(canonical).digest('hex')
  }

  async begin(scope: IdemScope, key: string, requestHash: string): Promise<IdemRecord | null> {
    const redisKey = this.buildKey(scope, key)
    const redis = this.redisService.getClient()

    const record: IdemRecord = {
      status: 'IN_PROGRESS',
      requestHash
    }

    // SET NX EX => create only if not exists (lock)
    const created = await redis.set(
      redisKey,
      JSON.stringify(record),
      'EX',
      60 * 10, // 10 minutes TTL
      'NX'
    )

    if (created === 'OK') {
      return null // First time - lock acquired
    }

    // Key already exists - fetch the record
    const existing = await redis.get(redisKey)
    if (!existing) {
      return null
    }

    return JSON.parse(existing) as IdemRecord
  }

  async complete(scope: IdemScope, key: string, requestHash: string, response: unknown): Promise<void> {
    const redisKey = this.buildKey(scope, key)
    const redis = this.redisService.getClient()

    const record: IdemRecord = {
      status: 'COMPLETED',
      requestHash,
      responseJson: JSON.stringify(response)
    }

    // Store for 1 hour
    await redis.set(redisKey, JSON.stringify(record), 'EX', 60 * 60)
  }

  async clear(scope: IdemScope, key: string): Promise<void> {
    const redisKey = this.buildKey(scope, key)
    const redis = this.redisService.getClient()
    await redis.del(redisKey)
  }
}
