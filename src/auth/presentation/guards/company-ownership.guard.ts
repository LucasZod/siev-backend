import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { UserRole } from '../../domain/entities/user.entity'
import { SKIP_COMPANY_OWNERSHIP_KEY } from '../decorators/skip-company-ownership.decorator'
import { IS_PUBLIC_KEY } from '../decorators/public.decorator'

@Injectable()
export class CompanyOwnershipGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    // Verifica se a rota tem @SkipCompanyOwnership()
    const skipOwnership = this.getRoutePermissionByKey(context, SKIP_COMPANY_OWNERSHIP_KEY)
    const isPublicRoute = this.getRoutePermissionByKey(context, IS_PUBLIC_KEY)

    if (isPublicRoute) return true
    if (skipOwnership) return true

    const request = context.switchToHttp().getRequest()
    const user = request.user
    const isCompanyUser = user?.role === UserRole.COMPANY_USER

    if (!user) throw new ForbiddenException('User not authenticated')

    // ADMIN, OPERATOR, AUDITOR podem acessar qualquer empresa
    if ([UserRole.ADMIN, UserRole.OPERATOR, UserRole.AUDITOR].includes(user.role)) return true

    // COMPANY_USER só pode acessar sua própria empresa
    if (isCompanyUser) {
      const resourceCompanyId = this.extractCompanyId(request)

      // Se não conseguir extrair companyId do recurso, bloqueia
      if (!resourceCompanyId) throw new ForbiddenException('Cannot determine resource ownership')

      // Se o usuário não tem companyId, bloqueia
      if (!user.companyId) throw new ForbiddenException('User is not associated with any company')

      // Verifica se o companyId do usuário corresponde ao do recurso
      if (user.companyId !== resourceCompanyId)
        throw new ForbiddenException('You can only access resources from your own company')

      return true
    }

    return false
  }

  private getRoutePermissionByKey(context: ExecutionContext, key: string): boolean {
    return this.reflector.getAllAndOverride<boolean>(key, [context.getHandler(), context.getClass()]) || false
  }

  private extractCompanyId(request: any): string | null {
    const isCompanyRoute = request.route?.path?.startsWith('/companies')
    const isPostMethod = request.method === 'POST'
    const isGetMethod = request.method === 'GET'
    // Para GET/PUT/DELETE /companies/:id - o ID é da própria company
    if (request.route.path === '/companies/:id') return request.params.id

    // Para GET /companies com query filters - COMPANY_USER deve usar seu próprio companyId
    if (isCompanyRoute && isGetMethod) return request.user.companyId

    // Para POST /companies - COMPANY_USER não pode criar companies
    if (isCompanyRoute && isPostMethod) return null

    // Para outros recursos (orders, payments, etc) - buscar companyId do body ou params
    // Isso será expandido quando implementarmos outros módulos
    return request.body?.companyId || request.params?.companyId || null
  }
}
