import { Injectable, LoggerService as NestLoggerService, Scope } from '@nestjs/common'

export interface LogContext {
  correlationId?: string
  orderId?: string
  eventId?: string
  externalRequestId?: string
  [key: string]: any
}

@Injectable({ scope: Scope.TRANSIENT })
export class LoggerService implements NestLoggerService {
  private context: string = 'Application'
  private contextData: LogContext = {}

  setContext(context: string): void {
    this.context = context
  }

  setContextData(data: LogContext): void {
    this.contextData = { ...this.contextData, ...data }
  }

  clearContextData(): void {
    this.contextData = {}
  }

  log(message: string, context?: LogContext) {
    this.print('info', message, context)
  }

  error(message: string, trace?: string, context?: LogContext) {
    this.print('error', message, { ...context, trace })
  }

  warn(message: string, context?: LogContext) {
    this.print('warn', message, context)
  }

  debug(message: string, context?: LogContext) {
    if (process.env.NODE_ENV === 'development') {
      this.print('debug', message, context)
    }
  }

  verbose(message: string, context?: LogContext) {
    if (process.env.NODE_ENV === 'development') {
      this.print('verbose', message, context)
    }
  }

  private print(level: string, message: string, context?: LogContext) {
    const logEntry = {
      timestamp: new Date().toISOString(),
      level,
      context: this.context,
      message,
      ...this.contextData
    }

    const logString = JSON.stringify(logEntry)

    switch (level) {
      case 'error':
        console.error(logString)
        break
      case 'warn':
        console.warn(logString)
        break
      case 'debug':
      case 'verbose':
        console.debug(logString)
        break
      default:
        console.log(logString)
    }
  }
}
