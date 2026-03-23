import { Controller, Get, Post, Patch, Body, Param, Query, Headers } from '@nestjs/common'
import { Roles } from '../../../auth/presentation/decorators/roles.decorator'
import { CurrentUser } from '../../../auth/presentation/decorators/current-user.decorator'
import { SkipCompanyOwnership } from '../../../auth/presentation/decorators/skip-company-ownership.decorator'
import { UserRole } from '../../../auth/domain/entities/user.entity'
import { CreateOrderUseCase } from '../../application/use-cases/create-order.use-case'
import { GetOrderUseCase } from '../../application/use-cases/get-order.use-case'
import { ListOrdersUseCase } from '../../application/use-cases/list-orders.use-case'
import { UpdateOrderStatusUseCase } from '../../application/use-cases/update-order-status.use-case'
import { CancelOrderUseCase } from '../../application/use-cases/cancel-order.use-case'
import { CreateOrderDto } from '../dto/create-order.dto'
import { QueryOrderDto } from '../dto/query-order.dto'
import { UpdateOrderStatusDto } from '../dto/update-order-status.dto'
import { CancelOrderDto } from '../dto/cancel-order.dto'
import { Scopes, SCOPES_VALUES } from 'src/auth/presentation/decorators/scopes.decorator'

@Controller('orders')
export class OrdersController {
  constructor(
    private readonly createOrderUseCase: CreateOrderUseCase,
    private readonly getOrderUseCase: GetOrderUseCase,
    private readonly listOrdersUseCase: ListOrdersUseCase,
    private readonly updateOrderStatusUseCase: UpdateOrderStatusUseCase,
    private readonly cancelOrderUseCase: CancelOrderUseCase
  ) {}

  @Post()
  @Scopes(SCOPES_VALUES.CREATE)
  @SkipCompanyOwnership()
  async create(
    @Body() createDto: CreateOrderDto,
    @CurrentUser() user: { id: string },
    @Headers('idempotency-key') idempotencyKey?: string
  ) {
    return this.createOrderUseCase.execute({
      ...createDto,
      idempotencyKey,
      createdBy: user.id
    })
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.OPERATOR, UserRole.AUDITOR, UserRole.COMPANY_USER)
  @SkipCompanyOwnership()
  async list(@Query() query: QueryOrderDto, @CurrentUser() user: { id: string; role: UserRole; companyId?: string }) {
    const filters = {
      ...query,
      createdAfter: query.createdAfter ? new Date(query.createdAfter) : undefined,
      createdBefore: query.createdBefore ? new Date(query.createdBefore) : undefined
    }

    return this.listOrdersUseCase.execute(filters, user)
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.OPERATOR, UserRole.AUDITOR, UserRole.COMPANY_USER)
  async get(@Param('id') id: string) {
    return this.getOrderUseCase.execute(id)
  }

  @Patch(':id/status')
  @Roles(UserRole.ADMIN, UserRole.OPERATOR, UserRole.COMPANY_USER)
  async updateStatus(
    @Param('id') id: string,
    @Body() updateDto: UpdateOrderStatusDto,
    @CurrentUser() user: { id: string }
  ) {
    return this.updateOrderStatusUseCase.execute(id, updateDto.status, user.id, updateDto.notes)
  }

  @Patch(':id/cancel')
  @Roles(UserRole.ADMIN, UserRole.OPERATOR)
  @SkipCompanyOwnership()
  async cancel(@Param('id') id: string, @Body() cancelDto: CancelOrderDto, @CurrentUser() user: { id: string }) {
    return this.cancelOrderUseCase.execute(id, user.id, cancelDto.reason)
  }
}
