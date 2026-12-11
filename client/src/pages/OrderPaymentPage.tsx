import { useEffect, useState } from 'react'
import { ArrowLeft, Copy, Loader2, Receipt, RefreshCw } from 'lucide-react'
import { Link, Navigate, useParams } from 'react-router'
import { useRealtime } from '../contexts/RealtimeContext'
import { useToast } from '../contexts/ToastContext'
import { formatCurrency, formatDate, getApiErrorMessage, getOrderStatusMeta } from '../lib/format'
import { useI18n } from '../lib/i18n'
import { getOrderTotal, getPaymentDeadline, isPaymentConfirmed, loadPaymentOrders } from '../lib/orderPayment'
import type { OrderSummary } from '../types/api'

export default function OrderPaymentPage() {
  const { paymentId } = useParams()
  const id = Number(paymentId)
  if (!Number.isSafeInteger(id) || id <= 0) return <Navigate to="/orders" replace />
  return <PaymentDetails key={id} paymentId={id} />
}

function PaymentDetails({ paymentId }: { paymentId: number }) {
  const { lang, t } = useI18n()
  const toast = useToast()
  const { lastPaymentSuccessAt, paymentConnected } = useRealtime()
  const [orders, setOrders] = useState<OrderSummary[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [revision, setRevision] = useState(0)
  const [now, setNow] = useState(Date.now)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(null)
    loadPaymentOrders(paymentId, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setOrders(data)
          setNow(Date.now())
        }
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) setError(getApiErrorMessage(err, t('payment.loadError'), lang))
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [paymentId, lastPaymentSuccessAt, paymentConnected, revision, lang, t])

  const code = `DH${paymentId}`
  const hasOrders = Boolean(orders?.length)
  const total = orders?.reduce((sum, order) => sum + getOrderTotal(order), 0) ?? 0
  const deadline = orders?.reduce(
    (earliest, order) => Math.min(earliest, getPaymentDeadline(order.createdAt)), Infinity
  ) ?? Infinity
  const hasDeadline = Number.isFinite(deadline)
  const allPending = hasOrders && orders?.every((order) => order.status === 'PENDING_PAYMENT')
  const confirmed = orders && isPaymentConfirmed(orders)
  const canCopy = allPending && hasDeadline && now < deadline && !loading && !error

  useEffect(() => {
    if (!allPending || !hasDeadline || now >= deadline) return
    const timer = window.setTimeout(() => setNow(Date.now()), deadline - now)
    return () => window.clearTimeout(timer)
  }, [allPending, hasDeadline, deadline, now])

  const copy = async (value: string) => {
    if (!canCopy || Date.now() >= deadline) return
    try {
      await navigator.clipboard.writeText(value)
      toast.success(t('common.copied', { text: value }))
    } catch {
      toast.error(t('common.copyFailed'))
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link to="/orders" className="inline-flex items-center gap-2 text-sm font-semibold text-stone-600 hover:text-orange-700">
        <ArrowLeft className="h-4 w-4" /> {t('payment.backToOrders')}
      </Link>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-2.5 text-2xl font-extrabold text-stone-900">
          <Receipt className="h-6 w-6 text-orange-600" /> {t('payment.title', { code })}
        </h1>
        <button
          type="button"
          disabled={loading}
          onClick={() => setRevision((value) => value + 1)}
          className="inline-flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-700 hover:border-orange-300 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> {t('payment.refresh')}
        </button>
      </header>

      <section aria-busy={loading} className="space-y-5 rounded-3xl border border-stone-200 bg-white p-5 sm:p-6">
        {error ? (
          <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>
        ) : loading ? (
          <p role="status" className="flex items-center gap-2 py-6 text-sm text-stone-600">
            <Loader2 className="h-5 w-5 animate-spin text-orange-600" /> {t('common.loading')}
          </p>
        ) : !hasOrders ? (
          <p className="py-6 text-sm text-stone-600">{t('payment.notFound')}</p>
        ) : (
          <>
            <p role="status" className={`rounded-xl px-4 py-3 text-sm font-semibold ${confirmed ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-900'}`}>
              {confirmed
                ? t('realtime.paymentConfirmedTitle')
                : canCopy
                  ? t('orders.payDeadline', { date: formatDate(new Date(deadline).toISOString(), true, lang) })
                  : allPending && hasDeadline
                    ? t('orders.payExpiredHint')
                    : t('payment.unavailable')}
            </p>
            <dl className="grid gap-4 rounded-2xl bg-stone-50 p-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-semibold text-stone-500">{t('cart.transferContent')}</dt>
                <dd className="mt-1.5 flex items-center gap-2 font-mono text-lg font-bold text-stone-900">
                  {code}
                  {canCopy && <CopyButton label={t('orders.copyPayCode')} onClick={() => void copy(code)} />}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-stone-500">{t(canCopy ? 'payment.amountDue' : 'payment.orderTotal')}</dt>
                <dd className="mt-1.5 flex items-center gap-2 text-lg font-bold text-orange-700">
                  {formatCurrency(total, lang)}
                  {canCopy && <CopyButton label={t('payment.copyAmount')} onClick={() => void copy(String(total))} />}
                </dd>
              </div>
            </dl>
            <div>
              <h2 className="text-sm font-bold text-stone-900">{t('payment.includedOrders')}</h2>
              <ul className="mt-2 divide-y divide-stone-100">
                {orders?.map((order) => {
                  const status = getOrderStatusMeta(order.status, lang)
                  return (
                    <li key={order.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-stone-900">{t('orders.orderNumber', { id: order.id })}</span>
                        <span className={`rounded-full px-2 py-1 text-xs font-semibold ${status.badgeClass}`}>{status.label}</span>
                      </div>
                      <span className="font-semibold text-stone-700">{formatCurrency(getOrderTotal(order), lang)}</span>
                    </li>
                  )
                })}
              </ul>
            </div>
          </>
        )}
      </section>
    </div>
  )
}

function CopyButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className="rounded-lg p-2 text-stone-500 hover:bg-orange-100 hover:text-orange-700">
      <Copy className="h-4 w-4" />
    </button>
  )
}
