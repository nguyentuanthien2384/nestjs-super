import type { OrderSummary, PaginatedRes } from '../types/api'
import http from './http'

const PAYMENT_WINDOW_MS = 24 * 60 * 60 * 1000
const PAGE_SIZE = 50

export function getOrderTotal(order: OrderSummary) {
  return order.items.reduce((total, item) => total + item.skuPrice * item.quantity, 0)
}

export function getPaymentDeadline(createdAt: string) {
  return new Date(createdAt).getTime() + PAYMENT_WINDOW_MS
}

export function isPaymentConfirmed(orders: Pick<OrderSummary, 'status'>[]) {
  return orders.every(({ status }) => status !== 'PENDING_PAYMENT') &&
    orders.some(({ status }) => status !== 'CANCELLED')
}

export async function loadPaymentOrders(paymentId: number, signal: AbortSignal) {
  const loadPage = (page: number) => http.get<PaginatedRes<OrderSummary>>('/orders', {
    params: { page, limit: PAGE_SIZE },
    signal
  })
  const { data: firstPage } = await loadPage(1)
  const orders = new Map(firstPage.data.map((order) => [order.id, order]))
  for (let page = 2; page <= firstPage.totalPages; page++) {
    const { data } = await loadPage(page)
    if (data.totalItems !== firstPage.totalItems) throw new Error('Order history changed')
    data.data.forEach((order) => orders.set(order.id, order))
  }
  if (orders.size !== firstPage.totalItems) throw new Error('Order history changed')
  return [...orders.values()].filter((order) => order.paymentId === paymentId)
}
