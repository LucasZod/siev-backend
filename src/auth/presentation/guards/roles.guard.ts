import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { ROLES_KEY } from '../decorators/roles.decorator'
import type { UserRole } from '../../domain/entities/user.entity'

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.getRequiredRoles(context)
    if (!requiredRoles.length) return true

    const { user } = context.switchToHttp().getRequest()
    if (!user || !user.role) throw new ForbiddenException('Insufficient permissions')

    const hasRole = requiredRoles.includes(user.role)
    if (!hasRole) throw new ForbiddenException('Insufficient permissions')

    return true
  }

  private getRequiredRoles(context: ExecutionContext): UserRole[] {
    return this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [context.getHandler(), context.getClass()]) || []
  }
}
