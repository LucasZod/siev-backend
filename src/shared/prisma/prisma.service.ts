import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { Pool } from 'pg'
import { LoggerService } from '../logger/logger.service'

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private logger: LoggerService

  constructor(
    private readonly configService: ConfigService,
    private readonly loggerService: LoggerService
  ) {
    const databaseUrl = configService.get<string>('DATABASE_URL')
    const pool = new Pool({ connectionString: databaseUrl })
    const adapter = new PrismaPg(pool)
    super({
      adapter,
      log: [
        { emit: 'event', level: 'query' },
        { emit: 'event', level: 'error' },
        { emit: 'event', level: 'warn' }
      ]
    })
    this.logger = loggerService
  }

  async onModuleInit() {
    this.logger.log('Connecting to database...')
    await this.$connect()
    this.logger.log('Database connected successfully')

    if (process.env.NODE_ENV === 'development') {
      this.$on('query' as never, (e: any) => {
        if (this.isNoLogger(e.query)) return
        this.logger.debug(`Query: ${e.query}`)
        this.logger.debug(`Duration: ${e.duration.toFixed(2)}ms`)
      })
    }

    this.$on('error' as never, (e: any) => {
      this.logger.error(`Database error: ${e.message}`)
    })

    this.$on('warn' as never, (e: any) => {
      this.logger.warn(`Database warning: ${e.message}`)
    })
  }

  async onModuleDestroy() {
    this.logger.log('Disconnecting from database...')
    await this.$disconnect()
    this.logger.log('Database disconnected')
  }

  async cleanDatabase() {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Cannot clean database in production')
    }

    const models = Reflect.ownKeys(this).filter(
      (key) => typeof key === 'string' && key[0] !== '_' && key !== 'constructor'
    )

    return Promise.all(models.map((model) => (this as any)[model].deleteMany()))
  }

  public isNoLogger(query: string): boolean {
    const entitiesWithoutLogging = ['outbox_events']
    return entitiesWithoutLogging.some((entity) => query.includes(entity))
  }
}
