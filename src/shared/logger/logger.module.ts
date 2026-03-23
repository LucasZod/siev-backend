import { Global, Module } from '@nestjs/common'
import { LoggerService } from './logger.service'
import { CorrelationIdInterceptor } from './correlation-id.interceptor'

@Global()
@Module({
  providers: [LoggerService, CorrelationIdInterceptor],
  exports: [LoggerService, CorrelationIdInterceptor]
})
export class LoggerModule {}
