import { Body, Controller, Get, Param, Put, Query } from '@nestjs/common'
import { ZodResponse } from 'nestjs-zod'
import { ManageOrderService } from 'src/routes/order/manage-order.service'
import {
  GetManageOrderListQueryDTO,
  GetOrderDetailResDTO,
  GetOrderListResDTO,
  GetOrderParamsDTO,
  UpdateOrderStatusBodyDTO,
  UpdateOrderStatusResDTO,
} from 'src/routes/order/order.dto'
import { ActiveUser } from 'src/shared/decorators/active-user.decorator'
import { AccessTokenPayload } from 'src/shared/types/jwt.type'

@Controller('manage-order/orders')
export class ManageOrderController {
  constructor(private readonly manageOrderService: ManageOrderService) {}

  @Get()
  @ZodResponse({ type: GetOrderListResDTO })
  list(@Query() query: GetManageOrderListQueryDTO, @ActiveUser() user: AccessTokenPayload) {
    return this.manageOrderService.list({
      query,
      userIdRequest: user.userId,
      roleNameRequest: user.roleName,
    })
  }

  @Get(':orderId')
  @ZodResponse({ type: GetOrderDetailResDTO })
  detail(@Param() param: GetOrderParamsDTO, @ActiveUser() user: AccessTokenPayload) {
    return this.manageOrderService.detail({
      orderId: param.orderId,
      userIdRequest: user.userId,
      roleNameRequest: user.roleName,
    })
  }

  @Put(':orderId/status')
  @ZodResponse({ type: UpdateOrderStatusResDTO })
  updateStatus(
    @Param() param: GetOrderParamsDTO,
    @Body() body: UpdateOrderStatusBodyDTO,
    @ActiveUser() user: AccessTokenPayload,
  ) {
    return this.manageOrderService.updateStatus({
      orderId: param.orderId,
      status: body.status,
      userIdRequest: user.userId,
      roleNameRequest: user.roleName,
    })
  }
}
