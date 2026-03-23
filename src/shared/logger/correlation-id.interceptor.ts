import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common'
import { Observable } from 'rxjs'
import { tap } from 'rxjs/operators'
import { nanoid } from 'nanoid'
import { LoggerService } from './logger.service'

export const CORRELATION_ID_HEADER = 'x-correlation-id'

@Injectable()
export class CorrelationIdInterceptor implements NestInterceptor {
  constructor(private readonly logger: LoggerService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest()
    const response = context.switchToHttp().getResponse()

    const correlationId = request.headers[CORRELATION_ID_HEADER] || nanoid()

    request.correlationId = correlationId
    response.setHeader(CORRELATION_ID_HEADER, correlationId)

    this.logger.setContextData({ correlationId })

    const now = Date.now()
    return next.handle().pipe(
      tap(() => {
        const duration = Date.now() - now
        this.logger.log(`Request processed in ${duration}ms`, {
          method: request.method,
          path: request.path,
          duration
        })
      })
    )
  }
}
