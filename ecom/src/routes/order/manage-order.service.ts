import { ForbiddenException, Injectable } from '@nestjs/common'
import { OrderNotFoundException } from 'src/routes/order/order.error'
import { GetManageOrderListQueryType } from 'src/routes/order/order.model'
import { OrderRepo } from 'src/routes/order/order.repo'
import { ALLOWED_ORDER_STATUS_TRANSITIONS, OrderStatusType } from 'src/shared/constants/order.constant'
import { RoleName } from 'src/shared/constants/role.constant'

@Injectable()
export class ManageOrderService {
  constructor(private readonly orderRepo: OrderRepo) {}

  validatePrivilege({
    userIdRequest,
    roleNameRequest,
    shopId,
  }: {
    userIdRequest: number
    roleNameRequest: string
    shopId: number | undefined | null
  }) {
    if (roleNameRequest !== RoleName.Admin && userIdRequest !== shopId) {
      throw new ForbiddenException()
    }
    return true
  }

  async list({
    query,
    userIdRequest,
    roleNameRequest,
  }: {
    query: GetManageOrderListQueryType
    userIdRequest: number
    roleNameRequest: string
  }) {
    if (roleNameRequest !== RoleName.Admin) {
      if (query.shopId && query.shopId !== userIdRequest) {
        throw new ForbiddenException()
      }
      return this.orderRepo.listForManagement({
        ...query,
        shopId: userIdRequest,
      })
    }
    return this.orderRepo.listForManagement(query)
  }

  async detail({
    orderId,
    userIdRequest,
    roleNameRequest,
  }: {
    orderId: number
    userIdRequest: number
    roleNameRequest: string
  }) {
    const order = await this.orderRepo.findById(orderId)
    if (!order) {
      throw OrderNotFoundException
    }
    this.validatePrivilege({
      userIdRequest,
      roleNameRequest,
      shopId: order.shopId,
    })
    return { ...order, nextStatuses: [...ALLOWED_ORDER_STATUS_TRANSITIONS[order.status]] }
  }

  async updateStatus({
    orderId,
    status,
    expectedStatus,
    userIdRequest,
    roleNameRequest,
  }: {
    orderId: number
    status: OrderStatusType
    expectedStatus?: OrderStatusType
    userIdRequest: number
    roleNameRequest: string
  }) {
    const order = await this.orderRepo.findById(orderId)
    if (!order) {
      throw OrderNotFoundException
    }
    this.validatePrivilege({
      userIdRequest,
      roleNameRequest,
      shopId: order.shopId,
    })
    return this.orderRepo.updateStatus({
      orderId,
      status,
      expectedStatus,
      updatedById: userIdRequest,
    })
  }
}
