import { NestFactory } from '@nestjs/core'
import { AppModule } from './app.module'
import { ValidationPipe } from '@nestjs/common'
import { LoggerService } from './shared/logger/logger.service'
import { HttpExceptionFilter } from './shared/filters/http-exception.filter'
import { CorrelationIdInterceptor } from './shared/logger/correlation-id.interceptor'
import inspector from 'node:inspector'

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    bufferLogs: true
  })

  const logger = await app.resolve(LoggerService)
  logger.setContext('Bootstrap')
  app.useLogger(logger)
  app.enableShutdownHooks()

  app.enableCors({
    origin: process.env.CORS_ORIGIN || '*',
    credentials: true
  })

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true
      }
    })
  )

  const correlationInterceptor = await app.resolve(CorrelationIdInterceptor)
  app.useGlobalInterceptors(correlationInterceptor)

  const httpExceptionFilter = await app.resolve(HttpExceptionFilter)
  app.useGlobalFilters(httpExceptionFilter)

  const shutdown = async () => {
    try {
      await app.close()
    } finally {
      if (inspector.url()) inspector.close()
      process.exit(0)
    }
  }

  process.on('SIGINT', shutdown)
  process.on('SIGTERM', shutdown)

  const port = process.env.PORT || 3000
  await app.listen(port)

  logger.log(`🚀 Application is running on: http://localhost:${port}`)
}

bootstrap()
