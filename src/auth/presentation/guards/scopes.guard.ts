import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { SCOPES_KEY } from '../decorators/scopes.decorator'

@Injectable()
export class ScopesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredScopes = this.getRequiredScopes(context)
    if (!requiredScopes.length) return true

    const { user } = context.switchToHttp().getRequest()
    if (!user || !user.scopes) throw new ForbiddenException('Insufficient permissions')

    const hasScope = requiredScopes.some((scope) => user.scopes.includes(scope))
    if (!hasScope) throw new ForbiddenException('Insufficient permissions')

    return true
  }

  private getRequiredScopes(context: ExecutionContext): string[] {
    return this.reflector.getAllAndOverride<string[]>(SCOPES_KEY, [context.getHandler(), context.getClass()]) || []
  }
}
