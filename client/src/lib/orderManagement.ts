import type { PermissionSummary } from '../types/api'

export const MANAGE_ORDERS_PATH = '/manage-order/orders'

export function getOrderManagementAccess(permissions: PermissionSummary[]) {
  return {
    list: permissions.some((p) => p.method === 'GET' && p.path === MANAGE_ORDERS_PATH),
    detail: permissions.some((p) => p.method === 'GET' && p.path === `${MANAGE_ORDERS_PATH}/:orderId`),
    update: permissions.some((p) => p.method === 'PUT' && p.path === `${MANAGE_ORDERS_PATH}/:orderId/status`)
  }
}
