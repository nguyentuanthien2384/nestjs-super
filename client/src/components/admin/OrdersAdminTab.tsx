import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { ChevronDown, Loader2, MessageCircle, PackageCheck, RefreshCw } from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import {
  formatCurrency,
  formatDate,
  getApiErrorMessage,
  getLocalizedProductName,
  getOrderStatusMeta,
  getOrderStatusTabs
} from '../../lib/format'
import http from '../../lib/http'
import { useI18n } from '../../lib/i18n'
import { MANAGE_ORDERS_PATH } from '../../lib/orderManagement'
import type {
  AdminUser,
  ManageOrderDetail,
  OrderStatus,
  OrderSummary,
  PaginatedRes
} from '../../types/api'
import Pagination from '../Pagination'

interface OrdersAdminTabProps {
  canViewDetail: boolean
  canUpdate: boolean
}

interface OrderDetailsProps {
  orderId: number
  saving: boolean
  canUpdate: boolean
  onUpdate: (order: ManageOrderDetail, status: OrderStatus) => Promise<void>
}

function OrderDetails({ orderId, saving, canUpdate, onUpdate }: OrderDetailsProps) {
  const { user } = useAuth()
  const { lang, t } = useI18n()
  const [order, setOrder] = useState<ManageOrderDetail | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [revision, setRevision] = useState(0)
  const [status, setStatus] = useState<OrderStatus | ''>('')

  useEffect(() => {
    const controller = new AbortController()
    setError(null)
    http.get<ManageOrderDetail>(`${MANAGE_ORDERS_PATH}/${orderId}`, { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setOrder(data)
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) setError(getApiErrorMessage(err, t('orders.detailLoadError'), lang))
      })
    return () => controller.abort()
  }, [orderId, revision, lang, t])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (canUpdate && status && order?.nextStatuses?.includes(status)) {
      void onUpdate(order, status)
    }
  }

  return (
    <div id={`manage-order-${orderId}`} className="space-y-5 border-t border-stone-100 px-4 py-5 sm:px-5">
      {error ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-red-700">
          <p>{error}</p>
          <button
            type="button"
            onClick={() => {
              setError(null)
              setRevision((value) => value + 1)
            }}
            className="font-semibold underline"
          >
            {t('common.retry')}
          </button>
        </div>
      ) : !order ? (
        <p role="status" className="flex items-center gap-2 text-sm text-stone-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          {t('orders.loadingDetail')}
        </p>
      ) : (
        <>
          <div className="grid gap-y-4 sm:grid-cols-[1fr_2fr] sm:gap-x-6">
            <div className="min-w-0 space-y-1 rounded-xl bg-stone-50 p-4 text-sm text-stone-700">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wide text-stone-500">
                  {t('orders.receiverInfo')}
                </h3>
                {user?.id !== order.userId && (
                  <Link
                    to={`/chat?to=${order.userId}&name=${encodeURIComponent(order.receiver.name)}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-orange-200 bg-white px-2 py-1 text-[11px] font-semibold text-orange-700 transition hover:bg-orange-50"
                  >
                    <MessageCircle className="h-3 w-3" />
                    {t('adminOrders.chatBuyer')}
                  </Link>
                )}
              </div>
              <p className="font-semibold text-stone-900">{order.receiver.name}</p>
              <p>{order.receiver.phone}</p>
              <p className="wrap-break-word">{order.receiver.address}</p>
              <p className="pt-1 text-xs text-stone-400">
                {t('adminOrders.buyer', { id: order.userId })}
              </p>
            </div>
            <ul className="divide-y divide-stone-100 text-sm" aria-label={t('common.products')}>
              {order.items.map((item) => (
                <li key={item.id} className="flex items-start justify-between gap-4 py-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-stone-900">
                      {getLocalizedProductName(item.productName, item.productTranslations, lang)}
                    </p>
                    <p className="text-xs text-stone-500">
                      {item.skuValue && `${t('cart.variantLabel', { value: item.skuValue })} · `}×{item.quantity}
                    </p>
                  </div>
                  <span className="shrink-0 font-semibold">{formatCurrency(item.skuPrice * item.quantity, lang)}</span>
                </li>
              ))}
            </ul>
          </div>

          {canUpdate && Boolean(order.nextStatuses?.length) && (
            <form onSubmit={submit} className="space-y-2 rounded-xl border border-stone-200 p-4">
              <label htmlFor={`manage-status-${orderId}`} className="block text-sm font-bold text-stone-900">
                {t('adminOrders.nextStatus')}
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  id={`manage-status-${orderId}`}
                  value={status}
                  onChange={(event) => setStatus(event.target.value as OrderStatus | '')}
                  disabled={saving}
                  className="h-10 rounded-lg border border-stone-300 bg-white px-3 text-sm text-stone-800"
                >
                  <option value="">{t('adminOrders.selectStatus')}</option>
                  {order.nextStatuses.map((nextStatus) => (
                    <option key={nextStatus} value={nextStatus}>{getOrderStatusMeta(nextStatus, lang).label}</option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={!status || saving}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-orange-600 px-4 text-sm font-bold text-white hover:bg-orange-700 disabled:opacity-50"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  {t('adminOrders.updateStatus')}
                </button>
              </div>
              {(status === 'RETURNED' || (status === 'CANCELLED' && order.status !== 'PENDING_PAYMENT')) && (
                <p className="text-xs text-amber-800">{t('adminOrders.refundNote')}</p>
              )}
            </form>
          )}
        </>
      )}
    </div>
  )
}

export default function OrdersAdminTab({ canViewDetail, canUpdate }: OrdersAdminTabProps) {
  const { user } = useAuth()
  const { lang, t } = useI18n()
  const toast = useToast()
  const isAdmin = user?.role.name === 'ADMIN'
  const [status, setStatus] = useState<OrderStatus | 'ALL'>('ALL')
  const [shopIdFilter, setShopIdFilter] = useState('')
  const [shops, setShops] = useState<AdminUser[]>([])
  const [shopsComplete, setShopsComplete] = useState(false)
  const [page, setPage] = useState(1)
  const [result, setResult] = useState<PaginatedRes<OrderSummary> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [revision, setRevision] = useState(0)
  const [openOrderId, setOpenOrderId] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  const saveInProgress = useRef(false)

  const canReadUsers = Boolean(
    user &&
      (isAdmin || user.role.permissions.some((p) => p.method === 'GET' && p.path === '/users'))
  )

  useEffect(() => {
    if (!isAdmin || !canReadUsers) return
    let active = true
    http
      .get<PaginatedRes<AdminUser>>('/users', { params: { page: 1, limit: 100 } })
      .then((res) => {
        if (!active) return
        setShops(res.data.data)
        setShopsComplete(res.data.totalItems <= 100)
      })
      .catch(() => {
        if (active) setShopsComplete(false)
      })
    return () => {
      active = false
    }
  }, [isAdmin, canReadUsers])

  const parsedShopId = Number(shopIdFilter.trim())
  const validShopId =
    isAdmin && Number.isInteger(parsedShopId) && parsedShopId > 0 ? parsedShopId : undefined

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(null)
    http.get<PaginatedRes<OrderSummary>>(MANAGE_ORDERS_PATH, {
      signal: controller.signal,
      params: {
        page,
        limit: 10,
        status: status === 'ALL' ? undefined : status,
        shopId: validShopId
      }
    }).then(({ data }) => {
      if (controller.signal.aborted) return
      const lastPage = Math.max(1, data.totalPages)
      if (data.page > lastPage) {
        setPage(lastPage)
        return
      }
      setResult(data)
      setLoading(false)
    }).catch((err: unknown) => {
      if (controller.signal.aborted) return
      setError(getApiErrorMessage(err, t('orders.loadError'), lang))
      setLoading(false)
    })
    return () => controller.abort()
  }, [page, status, validShopId, revision, lang, t])

  const refresh = () => {
    setLoading(true)
    setRevision((value) => value + 1)
  }

  const updateStatus = async (order: ManageOrderDetail, nextStatus: OrderStatus) => {
    if (saveInProgress.current) return
    saveInProgress.current = true
    setSaving(true)
    try {
      await http.put(`${MANAGE_ORDERS_PATH}/${order.id}/status`, {
        status: nextStatus,
        expectedStatus: order.status
      })
      toast.success(t('adminOrders.updated', { id: order.id }))
    } catch (err) {
      toast.error(getApiErrorMessage(err, t('adminOrders.updateFailed'), lang))
    } finally {
      refresh()
      setSaving(false)
      saveInProgress.current = false
    }
  }

  return (
    <section className="space-y-4" aria-labelledby="admin-orders-title">
      <div className="flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4">
        <div>
          <h2 id="admin-orders-title" className="flex items-center gap-2 text-lg font-extrabold text-stone-900">
            <PackageCheck className="h-5 w-5 text-orange-600" />
            {t('adminOrders.title')}
          </h2>
          {!loading && !error && result && (
            <p className="mt-0.5 text-sm text-stone-500">{t('adminOrders.count', { count: result.totalItems })}</p>
          )}
        </div>
        <div className="flex flex-wrap items-end gap-2">
          {isAdmin && (
            <label className="space-y-1 text-xs font-semibold text-stone-700">
              <span className="block">{t('adminOrders.filterShop')}</span>
              {shops.length > 0 && shopsComplete ? (
                <select
                  value={shopIdFilter}
                  onChange={(event) => {
                    setLoading(true)
                    setShopIdFilter(event.target.value)
                    setPage(1)
                    setOpenOrderId(null)
                  }}
                  disabled={saving}
                  className="h-9 max-w-48 rounded-lg border border-stone-200 bg-white px-3 text-sm"
                >
                  <option value="">{t('adminOrders.allShops')}</option>
                  {shops.map((s) => (
                    <option key={s.id} value={String(s.id)}>
                      #{s.id} · {s.name}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="number"
                  min={1}
                  value={shopIdFilter}
                  onChange={(event) => {
                    setLoading(true)
                    setShopIdFilter(event.target.value)
                    setPage(1)
                    setOpenOrderId(null)
                  }}
                  disabled={saving}
                  placeholder={t('adminOrders.shopIdPlaceholder')}
                  className="h-9 w-28 rounded-lg border border-stone-200 bg-white px-3 text-sm"
                />
              )}
            </label>
          )}
          <label className="space-y-1 text-xs font-semibold text-stone-700">
            <span className="block">{t('adminOrders.filterStatus')}</span>
            <select
              value={status}
              onChange={(event) => {
                setLoading(true)
                setStatus(event.target.value as OrderStatus | 'ALL')
                setPage(1)
                setOpenOrderId(null)
              }}
              disabled={saving}
              className="h-9 rounded-lg border border-stone-200 bg-white px-3 text-sm"
            >
              {getOrderStatusTabs(lang).map((tab) => <option key={tab.key} value={tab.key}>{tab.label}</option>)}
            </select>
          </label>
          <button
            type="button"
            onClick={refresh}
            disabled={loading || saving}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-stone-200 px-3 text-sm font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-50"
          >
            <RefreshCw className="h-4 w-4" />
            {t('adminOrders.refresh')}
          </button>
        </div>
      </div>

      {loading ? (
        <p role="status" className="flex items-center justify-center gap-2 rounded-2xl border border-stone-200 bg-white p-10 text-sm text-stone-500">
          <Loader2 className="h-5 w-5 animate-spin text-orange-600" />
          {t('orders.loading')}
        </p>
      ) : error ? (
        <div role="alert" className="space-y-2 rounded-2xl border border-red-200 bg-white p-8 text-center text-sm text-red-700">
          <p>{error}</p>
          <button type="button" onClick={refresh} className="font-semibold underline">{t('common.retry')}</button>
        </div>
      ) : !result?.data.length ? (
        <p className="rounded-2xl border border-stone-200 bg-white p-10 text-center text-sm text-stone-500">
          {t(status === 'ALL' ? 'orders.emptyTitle' : 'orders.emptyFiltered')}
        </p>
      ) : (
        <>
          {result.data.map((order) => {
            const meta = getOrderStatusMeta(order.status, lang)
            const total = order.items.reduce((sum, item) => sum + item.skuPrice * item.quantity, 0)
            const expanded = canViewDetail && openOrderId === order.id
            return (
              <article key={order.id} className="rounded-2xl border border-stone-200 bg-white">
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-5">
                  <div>
                    <h3 className="font-bold text-stone-900">{t('orders.orderNumber', { id: order.id })}</h3>
                    <p className="mt-0.5 text-xs text-stone-500">
                      {formatDate(order.createdAt, true, lang)} · DH{order.paymentId}
                      {order.shopId !== null && ` · ${t('adminOrders.shop', { id: order.shopId })}`}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${meta.badgeClass}`}>{meta.label}</span>
                    <span className="text-sm font-extrabold text-stone-900">{formatCurrency(total, lang)}</span>
                    {canViewDetail && (
                      <button
                        type="button"
                        aria-expanded={expanded}
                        aria-controls={expanded ? `manage-order-${order.id}` : undefined}
                        aria-label={t('orders.detailTitle', { id: order.id })}
                        disabled={saving}
                        onClick={() => setOpenOrderId(expanded ? null : order.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-50"
                      >
                        {t(expanded ? 'common.close' : 'orders.detailBtn')}
                        <ChevronDown className={`h-4 w-4 ${expanded ? 'rotate-180' : ''}`} />
                      </button>
                    )}
                  </div>
                </div>
                {expanded && <OrderDetails orderId={order.id} saving={saving} canUpdate={canUpdate} onUpdate={updateStatus} />}
              </article>
            )
          })}
          <Pagination
            page={page}
            totalPages={result.totalPages}
            onPageChange={(nextPage) => {
              if (saving || nextPage === page) return
              setLoading(true)
              setPage(nextPage)
              setOpenOrderId(null)
            }}
          />
        </>
      )}
    </section>
  )
}
