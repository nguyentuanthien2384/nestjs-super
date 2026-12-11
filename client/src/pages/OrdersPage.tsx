import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { isAxiosError } from 'axios'
import {
  AlertTriangle,
  Clock,
  Eye,
  ImagePlus,
  Loader2,
  MapPin,
  MessageCircle,
  PackageCheck,
  Phone,
  Plus,
  Receipt,
  RotateCcw,
  Star,
  Store,
  Trash2,
  User,
  X,
  XCircle
} from 'lucide-react'
import ImageUploadButton from '../components/ImageUploadButton'
import Pagination from '../components/Pagination'
import ProductImage from '../components/ProductImage'
import StarRating from '../components/StarRating'
import { useAuth } from '../contexts/AuthContext'
import { useRealtime } from '../contexts/RealtimeContext'
import { useToast } from '../contexts/ToastContext'
import {
  formatCurrency,
  formatDate,
  getApiErrorMessage,
  getLocalizedProductName,
  getOrderStatusMeta,
  getOrderStatusTabs,
  getValidImageUrl
} from '../lib/format'
import { useI18n } from '../lib/i18n'
import http from '../lib/http'
import { getOrderTotal, getPaymentDeadline } from '../lib/orderPayment'
import type {
  MediaType,
  OrderDetail,
  OrderItemSnapshot,
  OrderStatus,
  OrderSummary,
  PaginatedRes,
  Review
} from '../types/api'

const VALID_ORDER_STATUSES: ReadonlySet<OrderStatus> = new Set([
  'PENDING_PAYMENT',
  'PENDING_PICKUP',
  'PENDING_DELIVERY',
  'DELIVERED',
  'RETURNED',
  'CANCELLED'
])

interface ReviewTarget {
  orderId: number
  item: OrderItemSnapshot
  delivered: boolean
}

export default function OrdersPage() {
  const { user } = useAuth()
  const { lastPaymentSuccessAt } = useRealtime()
  const { lang, t } = useI18n()
  const toast = useToast()
  const [searchParams, setSearchParams] = useSearchParams()

  const statusTabs = useMemo(() => getOrderStatusTabs(lang), [lang])

  const rawStatus = searchParams.get('status') as OrderStatus | null
  const statusParam = rawStatus && VALID_ORDER_STATUSES.has(rawStatus) ? rawStatus : null
  const page = Math.max(1, Number(searchParams.get('page')) || 1)

  const [orders, setOrders] = useState<OrderSummary[]>([])
  const [totalItems, setTotalItems] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Detail modal
  const [detailOrder, setDetailOrder] = useState<OrderDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const detailRequestIdRef = useRef(0)

  // Cancel confirmation modal
  const [cancelOrderId, setCancelOrderId] = useState<number | null>(null)
  const [isCancelling, setIsCancelling] = useState(false)

  // Review modal
  const [reviewTarget, setReviewTarget] = useState<ReviewTarget | null>(null)
  const [reviewRating, setReviewRating] = useState(5)
  const [reviewContent, setReviewContent] = useState('')
  const [reviewImageInput, setReviewImageInput] = useState('')
  const [reviewMediaType, setReviewMediaType] = useState<MediaType>('IMAGE')
  const [reviewMedias, setReviewMedias] = useState<Array<{ url: string; type: MediaType }>>([])
  const [isReviewing, setIsReviewing] = useState(false)
  const [existingReview, setExistingReview] = useState<Review | null>(null)
  const [reviewLoading, setReviewLoading] = useState(false)
  const [reviewError, setReviewError] = useState(false)
  const [reviewRevision, setReviewRevision] = useState(0)
  const reviewDialogRef = useRef<HTMLDialogElement>(null)
  const canSubmitReview = reviewTarget?.delivered && (existingReview
    ? existingReview.updateCount < 1 && user?.role.permissions.some((p) => p.method === 'PUT' && p.path === '/reviews/:reviewId')
    : user?.role.permissions.some((p) => p.method === 'POST' && p.path === '/reviews'))

  const fetchOrders = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const res = await http.get<PaginatedRes<OrderSummary>>('/orders', {
        params: {
          page,
          limit: 10,
          status: statusParam || undefined
        }
      })
      setOrders(res.data.data)
      setTotalItems(res.data.totalItems)
      setTotalPages(Math.max(1, res.data.totalPages))
    } catch (err) {
      setError(getApiErrorMessage(err, t('orders.loadError'), lang))
    } finally {
      setIsLoading(false)
    }
  }, [page, statusParam, lang, t])

  useEffect(() => {
    void fetchOrders()
  }, [fetchOrders])

  // Auto-refresh orders & active detail modal when Socket.IO /payment emits payment success
  const prevPaymentAtRef = useRef<number | null>(lastPaymentSuccessAt)
  const detailOrderRef = useRef<OrderDetail | null>(detailOrder)
  useEffect(() => {
    detailOrderRef.current = detailOrder
  }, [detailOrder])

  useEffect(() => {
    if (!lastPaymentSuccessAt || lastPaymentSuccessAt === prevPaymentAtRef.current) return
    prevPaymentAtRef.current = lastPaymentSuccessAt
    void fetchOrders()
    const currentDetail = detailOrderRef.current
    if (currentDetail && currentDetail.status === 'PENDING_PAYMENT') {
      const reqId = detailRequestIdRef.current
      http
        .get<OrderDetail>(`/orders/${currentDetail.id}`)
        .then((res) => {
          if (detailRequestIdRef.current === reqId) setDetailOrder(res.data)
        })
        .catch(() => {})
    }
  }, [lastPaymentSuccessAt, fetchOrders])

  const setStatusTab = (key: OrderStatus | 'ALL') => {
    const next = new URLSearchParams()
    if (key !== 'ALL') next.set('status', key)
    setSearchParams(next)
  }

  const setPage = (nextPage: number) => {
    const next = new URLSearchParams(searchParams)
    next.set('page', String(nextPage))
    setSearchParams(next)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const openDetail = async (orderId: number) => {
    const reqId = ++detailRequestIdRef.current
    setDetailLoading(true)
    setDetailOrder(null)
    try {
      const res = await http.get<OrderDetail>(`/orders/${orderId}`)
      if (detailRequestIdRef.current !== reqId) return
      setDetailOrder(res.data)
    } catch (err) {
      if (detailRequestIdRef.current !== reqId) return
      toast.error(getApiErrorMessage(err, t('orders.detailLoadError'), lang))
    } finally {
      if (detailRequestIdRef.current === reqId) {
        setDetailLoading(false)
      }
    }
  }

  const confirmCancel = async () => {
    if (cancelOrderId === null) return
    setIsCancelling(true)
    try {
      await http.put(`/orders/${cancelOrderId}`, {})
      toast.success(t('orders.cancelledSuccess', { id: cancelOrderId }))
      setCancelOrderId(null)
      if (detailOrder?.id === cancelOrderId) {
        setDetailOrder(null)
      }
      await fetchOrders()
    } catch (err) {
      toast.error(getApiErrorMessage(err, t('orders.cancelFailed'), lang))
    } finally {
      setIsCancelling(false)
    }
  }

  const reviewUserId = user?.id

  useEffect(() => {
    const dialog = reviewDialogRef.current
    if (reviewTarget && dialog && !dialog.open) dialog.showModal()
  }, [reviewTarget])

  useEffect(() => {
    const productId = reviewTarget?.item.productId
    if (!reviewTarget || !productId || !reviewUserId) return
    const controller = new AbortController()
    const loadReview = async () => {
      let page = 1
      let totalPages = 1
      while (page <= totalPages) {
        const { data } = await http.get<PaginatedRes<Review>>(`/reviews/products/${productId}`, {
          params: { page, limit: 50 },
          signal: controller.signal
        })
        const match = data.data.find((review) =>
          review.orderId === reviewTarget.orderId && review.userId === reviewUserId
        )
        if (match) return match
        totalPages = data.totalPages
        page++
      }
      return null
    }

    setReviewLoading(true)
    setReviewError(false)
    void loadReview().then((review) => {
      if (controller.signal.aborted) return
      setExistingReview(review)
      setReviewRating(review?.rating || 5)
      setReviewContent(review?.content ?? '')
      setReviewMedias(review?.medias.map(({ url, type }) => ({ url, type })) ?? [])
      setReviewImageInput('')
      setReviewMediaType('IMAGE')
    }).catch(() => {
      if (!controller.signal.aborted) setReviewError(true)
    }).finally(() => {
      if (!controller.signal.aborted) setReviewLoading(false)
    })
    return () => controller.abort()
  }, [reviewTarget, reviewUserId, reviewRevision])

  const openReviewModal = (order: OrderSummary, item: OrderItemSnapshot) => {
    setExistingReview(null)
    setReviewLoading(true)
    setReviewError(false)
    setReviewTarget({ orderId: order.id, item, delivered: order.status === 'DELIVERED' })
  }

  const closeReviewModal = () => {
    reviewDialogRef.current?.close()
    setReviewTarget(null)
  }

  const handleAddReviewImage = () => {
    const valid = getValidImageUrl(reviewImageInput)
    if (!valid) {
      toast.warning(t('product.invalidUrlWarn'))
      return
    }
    if (reviewMedias.some((m) => m.url === valid)) return
    setReviewMedias((prev) => [...prev, { url: valid, type: reviewMediaType }])
    setReviewImageInput('')
  }

  const submitReview = async (e: FormEvent) => {
    e.preventDefault()
    if (!reviewTarget || reviewTarget.item.productId === null || !canSubmitReview || reviewLoading || reviewError || isReviewing) return
    const content = reviewContent.trim()
    if (!content) {
      toast.warning(t('product.reviewContentRequired'))
      return
    }
    setIsReviewing(true)
    try {
      const payload = {
        productId: reviewTarget.item.productId,
        orderId: reviewTarget.orderId,
        rating: reviewRating,
        content,
        medias: reviewMedias
      }
      if (existingReview) {
        await http.put(`/reviews/${existingReview.id}`, payload)
        toast.success(t('product.reviewUpdated'))
      } else {
        await http.post('/reviews', payload)
        toast.success(t('orders.reviewSent'))
      }
      closeReviewModal()
    } catch (err) {
      if (!existingReview && isAxiosError(err) && err.response?.status === 409) {
        reloadReview()
      }
      const fallback = existingReview ? t('product.reviewUpdateFailed') : t('orders.reviewSendFailed')
      toast.error(getApiErrorMessage(err, fallback, lang))
    } finally {
      setIsReviewing(false)
    }
  }

  const reloadReview = () => {
    setReviewLoading(true)
    setReviewError(false)
    setReviewRevision((value) => value + 1)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-extrabold tracking-tight text-stone-900">
            <PackageCheck className="h-6 w-6 text-orange-600" />
            {t('orders.title')}
          </h1>
          <p className="mt-0.5 text-sm text-stone-500">
            {t('orders.subtitle', { count: totalItems })}
          </p>
        </div>
      </div>

      {/* Status tabs */}
      <div className="overflow-x-auto rounded-2xl border border-stone-200/80 bg-white p-2">
        <div className="flex min-w-max gap-1">
          {statusTabs.map((tab) => {
            const active = (tab.key === 'ALL' && !statusParam) || statusParam === tab.key
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusTab(tab.key)}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition sm:text-sm ${
                  active
                    ? 'bg-orange-600 text-white shadow-xs'
                    : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
                }`}
              >
                {tab.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* List */}
      {isLoading ? (
        <div className="flex min-h-[38vh] flex-col items-center justify-center gap-3 rounded-3xl border border-stone-200 bg-white">
          <Loader2 className="h-7 w-7 animate-spin text-orange-600" />
          <p className="text-sm text-stone-500">{t('orders.loading')}</p>
        </div>
      ) : error ? (
        <div className="rounded-3xl border border-red-200 bg-white px-6 py-12 text-center">
          <p className="text-sm font-medium text-red-700">{error}</p>
          <button
            type="button"
            onClick={() => void fetchOrders()}
            className="mt-3 rounded-xl bg-orange-600 px-4 py-2 text-sm font-semibold text-white"
          >
            {t('common.retry')}
          </button>
        </div>
      ) : orders.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-stone-200/80 bg-white px-6 py-16 text-center">
          <PackageCheck className="h-10 w-10 text-stone-300" />
          <h2 className="text-base font-bold text-stone-900">{t('orders.emptyTitle')}</h2>
          <p className="text-sm text-stone-500">
            {statusParam ? t('orders.emptyFiltered') : t('orders.emptyAll')}
          </p>
          <Link
            to="/"
            className="mt-1 rounded-xl bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700"
          >
            {t('orders.goShopping')}
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const meta = getOrderStatusMeta(order.status, lang)
            const orderTotal = getOrderTotal(order)
            const payCode = `DH${order.paymentId}`
            const canReorder = ['DELIVERED', 'RETURNED', 'CANCELLED'].includes(order.status)

            return (
              <article
                key={order.id}
                className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white transition hover:border-stone-300"
              >
                {/* Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 bg-stone-50/70 px-4 py-3 sm:px-5">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm">
                    <span className="font-bold text-stone-900">
                      {t('orders.orderNumber', { id: order.id })}
                    </span>
                    <span className="text-stone-400">·</span>
                    <span className="text-stone-500">{formatDate(order.createdAt, true, lang)}</span>
                    <Link
                      to={`/orders/payments/${order.paymentId}`}
                      aria-label={t('payment.title', { code: payCode })}
                      title={t('payment.open')}
                      className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 font-mono text-xs font-semibold text-stone-600 ring-1 ring-stone-200 hover:text-orange-600"
                    >
                      {payCode}
                      <Receipt className="h-3 w-3" />
                    </Link>
                    {order.shopId !== null && (
                      <Link
                        to={`/?createdById=${order.shopId}`}
                        className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-xs font-semibold text-stone-600 ring-1 ring-stone-200 transition hover:border-orange-300 hover:text-orange-700"
                      >
                        <Store className="h-3 w-3 text-orange-600" />
                        {t('orders.shopLink', { id: order.shopId })}
                      </Link>
                    )}
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${meta.badgeClass}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
                    {meta.label}
                  </span>
                </div>

                {order.status === 'PENDING_PAYMENT' && (() => {
                  const deadlineMs = getPaymentDeadline(order.createdAt)
                  if (!Number.isFinite(deadlineMs)) return null
                  const expired = Date.now() >= deadlineMs
                  return (
                    <div className="flex items-center gap-1.5 border-b border-amber-100 bg-amber-50/60 px-4 py-2 text-xs text-amber-800 sm:px-5">
                      <Clock className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                      <span>
                        {expired
                          ? t('orders.payExpiredHint')
                          : t('orders.payDeadline', {
                              date: formatDate(new Date(deadlineMs).toISOString(), true, lang)
                            })}
                      </span>
                    </div>
                  )
                })()}

                {/* Items */}
                <div className="divide-y divide-stone-100 px-4 sm:px-5">
                  {order.items.map((item) => {
                    const displayName = getLocalizedProductName(
                      item.productName,
                      item.productTranslations,
                      lang
                    )
                    return (
                      <div
                        key={item.id}
                        className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <ProductImage
                            src={item.image}
                            alt={displayName}
                            seed={item.productId ?? item.id}
                            compact
                            className="h-14 w-14 shrink-0 ring-1 ring-stone-200/70"
                            roundedClass="rounded-xl"
                          />
                          <div className="min-w-0">
                            {item.productId ? (
                              <Link
                                to={`/products/${item.productId}`}
                                className="line-clamp-1 text-sm font-semibold text-stone-900 hover:text-orange-600"
                              >
                                {displayName}
                              </Link>
                            ) : (
                              <p className="line-clamp-1 text-sm font-semibold text-stone-900">
                                {displayName}
                              </p>
                            )}
                            <p className="mt-0.5 text-xs text-stone-500">
                              {t('cart.variantLabel', { value: item.skuValue })} · ×{item.quantity}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                          <span className="text-sm font-bold text-stone-800">
                            {formatCurrency(item.skuPrice * item.quantity, lang)}
                          </span>
                          {canReorder && item.productId !== null && (
                            <Link
                              to={`/products/${item.productId}${item.skuId === null ? '' : `?sku=${item.skuId}`}`}
                              aria-label={`${t('orders.reorder')} ${displayName}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-semibold text-stone-700 transition hover:border-orange-300 hover:text-orange-700"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              {t('orders.reorder')}
                            </Link>
                          )}
                          {(order.status === 'DELIVERED' || order.status === 'RETURNED') && item.productId !== null && (
                            <button
                              type="button"
                              onClick={() => openReviewModal(order, item)}
                              className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-100"
                            >
                              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                              {t(order.status === 'RETURNED' ? 'orders.viewReview' : 'orders.reviewBtn')}
                            </button>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>

                {/* Footer */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 bg-stone-50/40 px-4 py-3 sm:px-5">
                  <div className="text-sm">
                    <span className="text-stone-500">{t('orders.totalLabel')} </span>
                    <span className="text-base font-extrabold text-orange-600">
                      {formatCurrency(orderTotal, lang)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {order.shopId !== null && user?.id !== order.shopId && (
                      <Link
                        to={`/chat?to=${order.shopId}`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-700 transition hover:border-orange-300 hover:text-orange-700"
                      >
                        <MessageCircle className="h-3.5 w-3.5 text-orange-600" />
                        {t('orders.chatShop')}
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => void openDetail(order.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 transition hover:border-stone-300 hover:bg-stone-50"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      {t('orders.detailBtn')}
                    </button>
                    {order.status === 'PENDING_PAYMENT' && (
                      <button
                        type="button"
                        onClick={() => setCancelOrderId(order.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-100"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        {t('orders.cancelBtn')}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            )
          })}

          <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
        </div>
      )}

      {/* Order Detail Modal */}
      {(detailLoading || detailOrder) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="relative max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => {
                detailRequestIdRef.current++
                setDetailOrder(null)
                setDetailLoading(false)
              }}
              aria-label={t('common.close')}
              className="absolute right-4 top-4 rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
            >
              <X className="h-5 w-5" />
            </button>

            {detailLoading || !detailOrder ? (
              <div className="flex flex-col items-center justify-center gap-3 py-12">
                <Loader2 className="h-7 w-7 animate-spin text-orange-600" />
                <p className="text-sm text-stone-500">{t('orders.loadingDetail')}</p>
              </div>
            ) : (
              (() => {
                const detailMeta = getOrderStatusMeta(detailOrder.status, lang)
                return (
                  <div className="space-y-5">
                    <div>
                      <h2 className="text-lg font-extrabold text-stone-900">
                        {t('orders.detailTitle', { id: detailOrder.id })}
                      </h2>
                      <p className="mt-0.5 text-xs text-stone-500">
                        {t('orders.placedAt', { date: formatDate(detailOrder.createdAt, true, lang) })}{' '}
                        <Link to={`/orders/payments/${detailOrder.paymentId}`} className="font-mono font-semibold text-orange-700 hover:underline">
                          {t('payment.title', { code: `DH${detailOrder.paymentId}` })}
                        </Link>
                      </p>
                      <span
                        className={`mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${detailMeta.badgeClass}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${detailMeta.dotClass}`} />
                        {detailMeta.label}
                      </span>
                    </div>

                    {/* Receiver info */}
                    <div className="space-y-2 rounded-2xl bg-stone-50 p-4 text-sm">
                      <p className="text-xs font-bold uppercase tracking-wider text-stone-400">
                        {t('orders.receiverInfo')}
                      </p>
                      <p className="flex items-center gap-2 font-semibold text-stone-900">
                        <User className="h-4 w-4 text-stone-400" />
                        {detailOrder.receiver.name}
                      </p>
                      <p className="flex items-center gap-2 text-stone-700">
                        <Phone className="h-4 w-4 text-stone-400" />
                        {detailOrder.receiver.phone}
                      </p>
                      <p className="flex items-start gap-2 text-stone-700">
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-stone-400" />
                        {detailOrder.receiver.address}
                      </p>
                    </div>

                    {/* Items */}
                    <div className="divide-y divide-stone-100 rounded-2xl border border-stone-200 px-4">
                      {detailOrder.items.map((item) => (
                        <div key={item.id} className="flex items-center justify-between gap-3 py-3">
                          <div className="flex min-w-0 items-center gap-3">
                            <ProductImage
                              src={item.image}
                              alt={item.productName}
                              seed={item.productId ?? item.id}
                              compact
                              className="h-12 w-12 shrink-0"
                              roundedClass="rounded-lg"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-stone-900">
                                {getLocalizedProductName(
                                  item.productName,
                                  item.productTranslations,
                                  lang
                                )}
                              </p>
                              <p className="text-xs text-stone-500">
                                {item.skuValue} · {formatCurrency(item.skuPrice, lang)} × {item.quantity}
                              </p>
                            </div>
                          </div>
                          <span className="shrink-0 text-sm font-bold text-stone-900">
                            {formatCurrency(item.skuPrice * item.quantity, lang)}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center justify-between border-t border-stone-100 pt-3">
                      <span className="text-sm font-semibold text-stone-600">
                        {t('orders.grandTotal')}
                      </span>
                      <span className="text-xl font-extrabold text-orange-600">
                        {formatCurrency(getOrderTotal(detailOrder), lang)}
                      </span>
                    </div>
                  </div>
                )
              })()
            )}
          </div>
        </div>
      )}

      {/* Cancel Confirm Modal */}
      {cancelOrderId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-center gap-3 text-red-600">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-red-50">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-stone-900">
                  {t('orders.cancelConfirmTitle')}
                </h3>
                <p className="text-xs text-stone-500">
                  {t('orders.orderFullNumber', { id: cancelOrderId })}
                </p>
              </div>
            </div>
            <p className="mt-4 text-sm text-stone-600">{t('orders.cancelConfirmDesc')}</p>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                disabled={isCancelling}
                onClick={() => setCancelOrderId(null)}
                className="flex-1 rounded-xl border border-stone-200 py-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-50"
              >
                {t('common.back')}
              </button>
              <button
                type="button"
                disabled={isCancelling}
                onClick={() => void confirmCancel()}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-red-600 py-2.5 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {isCancelling && <Loader2 className="h-4 w-4 animate-spin" />}
                {t('orders.cancelBtn')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Write Review Modal */}
      {reviewTarget && (
        <dialog
          ref={reviewDialogRef}
          aria-labelledby="order-review-title"
          onCancel={(event) => {
            event.preventDefault()
            if (!isReviewing) closeReviewModal()
          }}
          className="relative m-auto max-h-[88vh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl backdrop:bg-black/50"
        >
          <button
            type="button"
            disabled={isReviewing}
            onClick={closeReviewModal}
            aria-label={t('common.close')}
            className="absolute right-4 top-4 rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
          >
            <X className="h-4 w-4" />
          </button>

          <h2 id="order-review-title" className="pr-5 text-lg font-extrabold text-stone-900">
            {t(reviewLoading || reviewError
              ? 'orders.reviewBtn'
              : existingReview && canSubmitReview
                ? 'product.editReviewTitle'
                : canSubmitReview ? 'orders.writeReviewTitle' : 'orders.viewReview')}
          </h2>
          <p className="mt-0.5 text-xs text-stone-500">
            {t('orders.orderNumber', { id: reviewTarget.orderId })} ·{' '}
            {getLocalizedProductName(
              reviewTarget.item.productName,
              reviewTarget.item.productTranslations,
              lang
            )}{' '}
            ({reviewTarget.item.skuValue})
          </p>

          {reviewLoading ? (
            <p role="status" className="mt-5 flex items-center gap-2 text-sm text-stone-600">
              <Loader2 className="h-4 w-4 animate-spin text-orange-600" /> {t('common.loading')}
            </p>
          ) : reviewError ? (
            <div className="mt-5 space-y-3">
              <p role="alert" className="text-sm text-red-700">{t('orders.reviewLoadFailed')}</p>
              <button type="button" onClick={reloadReview} className="rounded-lg border border-stone-200 px-3 py-2 text-xs font-semibold hover:bg-stone-50">
                {t('common.retry')}
              </button>
            </div>
          ) : !canSubmitReview ? (
            existingReview ? (
              <div className="mt-5 space-y-3 rounded-2xl bg-stone-50 p-4 text-sm text-stone-700">
                <StarRating value={existingReview.rating} showLabel />
                <p className="whitespace-pre-wrap wrap-break-word">{existingReview.content}</p>
                {existingReview.medias.length > 0 && (
                  <ul className="flex flex-wrap gap-2">
                    {existingReview.medias.map((media, index) => {
                      const url = getValidImageUrl(media.url)
                      return url && (
                        <li key={media.id}>
                          <a href={url} target="_blank" rel="noreferrer" className="inline-flex rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-orange-700 hover:underline">
                            {t(media.type === 'VIDEO' ? 'product.mediaTypeVideo' : 'product.mediaTypeImage')} {index + 1}
                          </a>
                        </li>
                      )
                    })}
                  </ul>
                )}
                {existingReview.updateCount >= 1 && <p className="text-xs text-stone-500">{t('orders.reviewEditUsed')}</p>}
              </div>
            ) : <p className="mt-5 text-sm text-stone-500">{t('orders.noReview')}</p>
          ) : (
            <form onSubmit={(e) => void submitReview(e)} className="mt-5">
              <fieldset disabled={isReviewing} className="min-w-0 space-y-4">
                {existingReview && <p className="text-xs text-stone-500">{t('product.editReviewOnceHint')}</p>}
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-stone-600">
                    {t('orders.satisfactionLabel')}
                  </label>
                  <StarRating
                    value={reviewRating}
                    onChange={setReviewRating}
                    size="lg"
                    showLabel
                  />
                </div>

                <div>
                  <label htmlFor="order-review-content" className="mb-1.5 block text-xs font-semibold text-stone-600">
                    {t('orders.yourReviewLabel')}
                  </label>
                  <textarea
                    id="order-review-content"
                    required
                    rows={4}
                    value={reviewContent}
                    onChange={(e) => setReviewContent(e.target.value)}
                    placeholder={t('orders.reviewPlaceholder')}
                    className="w-full rounded-xl border border-stone-200 bg-stone-50 p-3 text-sm text-stone-900 focus:border-orange-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/15"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-stone-600">
                    {t('orders.attachMediaLabel')}
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <select
                      aria-label={t('orders.attachMediaLabel')}
                      value={reviewMediaType}
                      onChange={(e) => setReviewMediaType(e.target.value as MediaType)}
                      className="h-9 rounded-xl border border-stone-200 bg-stone-50 px-2 text-xs font-semibold text-stone-700"
                    >
                      <option value="IMAGE">{t('product.mediaTypeImage')}</option>
                      <option value="VIDEO">{t('product.mediaTypeVideo')}</option>
                    </select>
                    <div className="relative min-w-36 flex-1">
                      <ImagePlus className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                      <input
                        type="text"
                        aria-label={t('orders.reviewMediaUrl')}
                        value={reviewImageInput}
                        onChange={(e) => setReviewImageInput(e.target.value)}
                        placeholder="https://example.com/photo.jpg"
                        className="h-9 w-full rounded-xl border border-stone-200 bg-stone-50 pl-9 pr-3 text-xs focus:border-orange-500 focus:bg-white focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleAddReviewImage}
                      className="inline-flex h-9 items-center gap-1 rounded-xl border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-700 hover:bg-stone-50"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {t('common.add')}
                    </button>
                    <ImageUploadButton
                      multiple
                      compact
                      onUploaded={(urls) =>
                        setReviewMedias((prev) => {
                          const existing = new Set(prev.map((m) => m.url))
                          const additions = urls
                            .filter((u) => !existing.has(u))
                            .map((url) => ({ url, type: 'IMAGE' as MediaType }))
                          return [...prev, ...additions]
                        })
                      }
                    />
                  </div>
                  {reviewMedias.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {reviewMedias.map((m) => (
                        <div
                          key={m.url}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-stone-100 px-2.5 py-1 text-[11px] text-stone-600"
                        >
                          <span className="rounded bg-white px-1 text-[10px] font-bold">
                            {m.type}
                          </span>
                          <span className="max-w-40 truncate">{m.url}</span>
                          <button
                            type="button"
                            aria-label={`${t('common.delete')} ${m.url}`}
                            onClick={() =>
                              setReviewMedias((prev) => prev.filter((item) => item.url !== m.url))
                            }
                            className="text-stone-400 hover:text-red-600"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={closeReviewModal}
                    className="flex-1 rounded-xl border border-stone-200 py-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-50"
                  >
                    {t('common.cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={isReviewing}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-orange-600 py-2.5 text-sm font-bold text-white hover:bg-orange-700 disabled:opacity-50"
                  >
                    {isReviewing && <Loader2 className="h-4 w-4 animate-spin" />}
                    {t(existingReview ? 'common.save' : 'orders.submitReview')}
                  </button>
                </div>
              </fieldset>
            </form>
          )}
        </dialog>
      )}
    </div>
  )
}
