import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import Redis from 'ioredis'
import { LoggerService } from '../logger/logger.service'

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private client: Redis

  constructor(
    private readonly configService: ConfigService,
    private readonly logger: LoggerService
  ) {
    this.logger.setContext(RedisService.name)
  }

  async onModuleInit() {
    const redisUrl = this.configService.get<string>('REDIS_URL')
    if (!redisUrl) {
      throw new Error('REDIS_URL is not configured')
    }
    this.client = new Redis(redisUrl, {
      retryStrategy: (times) => {
        const delay = Math.min(times * 50, 2000)
        return delay
      },
      maxRetriesPerRequest: 3
    })

    this.client.on('connect', () => {
      this.logger.log('Redis connected')
    })

    this.client.on('error', (err) => {
      this.logger.error('Redis error', err.stack)
    })
  }

  async onModuleDestroy() {
    await this.client.quit()
    this.logger.log('Redis disconnected')
  }

  getClient(): Redis {
    return this.client
  }

  async get(key: string): Promise<string | null> {
    return this.client.get(key)
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    if (ttlSeconds) {
      await this.client.setex(key, ttlSeconds, value)
    } else {
      await this.client.set(key, value)
    }
  }

  async del(key: string): Promise<void> {
    await this.client.del(key)
  }

  async exists(key: string): Promise<boolean> {
    const result = await this.client.exists(key)
    return result === 1
  }

  async setNX(key: string, value: string, ttlSeconds?: number): Promise<boolean> {
    const result = await this.client.set(key, value, 'EX', ttlSeconds || 3600, 'NX')
    return result === 'OK'
  }

  async acquireLock(lockKey: string, ttlSeconds: number = 30): Promise<boolean> {
    return this.setNX(lockKey, '1', ttlSeconds)
  }

  async releaseLock(lockKey: string): Promise<void> {
    await this.del(lockKey)
  }

  async checkIdempotency(idempotencyKey: string): Promise<string | null> {
    return this.get(`idempotency:${idempotencyKey}`)
  }

  async setIdempotency(idempotencyKey: string, response: any, ttlSeconds: number = 86400): Promise<void> {
    await this.set(`idempotency:${idempotencyKey}`, JSON.stringify(response), ttlSeconds)
  }
}
