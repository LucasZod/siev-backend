import { Global, Module } from '@nestjs/common'
import { ConfigModule as NestConfigModule } from '@nestjs/config'
import { envSchema } from './env.schema'

@Global()
@Module({
  imports: [
    NestConfigModule.forRoot({
      isGlobal: true,
      validate: (config) => {
        const result = envSchema.safeParse(config)
        if (!result.success) {
          const errors = result.error.issues.map((err) => `${err.path.join('.')}: ${err.message}`)
          throw new Error(`Config validation error:\n${errors.join('\n')}`)
        }
        return result.data
      }
    })
  ]
})
export class ConfigModule {}
