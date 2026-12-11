import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Loader2,
  MapPin,
  MessageCircle,
  Minus,
  Phone,
  Plus,
  ShoppingBag,
  ShoppingCart,
  Store,
  Trash2,
  User,
  X
} from 'lucide-react'
import ProductImage from '../components/ProductImage'
import { useAuth } from '../contexts/AuthContext'
import { useCart } from '../contexts/CartContext'
import { useRealtime } from '../contexts/RealtimeContext'
import { useToast } from '../contexts/ToastContext'
import { formatCurrency, getApiErrorMessage, getLocalizedProductName, getValidImageUrl } from '../lib/format'
import { useI18n } from '../lib/i18n'
import http from '../lib/http'
import { isPaymentConfirmed } from '../lib/orderPayment'
import type {
  CartItemDetail,
  CreateOrderRes,
  CreateOrderShopPayload,
  OrderDetail,
  OrderReceiver,
  ProductDetail,
  SKU
} from '../types/api'

export default function CartPage() {
  const { user } = useAuth()
  const { lang, t } = useI18n()
  const { groups, isLoading, error, fetchCart, updateCartItem, removeCartItems } = useCart()
  const { paymentConnected, lastPaymentSuccessAt } = useRealtime()
  const toast = useToast()
  const navigate = useNavigate()

  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())
  const hasInitializedSelectionRef = useRef(false)
  const [busyItemId, setBusyItemId] = useState<number | null>(null)
  const [isDeletingBulk, setIsDeletingBulk] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Receiver info (shared or per-shop)
  const [receiverName, setReceiverName] = useState('')
  const [receiverPhone, setReceiverPhone] = useState('')
  const [receiverAddress, setReceiverAddress] = useState('')
  const [usePerShopReceiver, setUsePerShopReceiver] = useState(false)
  const [shopReceivers, setShopReceivers] = useState<Record<number, OrderReceiver>>({})

  // Variant switcher modal
  const productDetailCacheRef = useRef<Map<number, ProductDetail>>(new Map())
  const [variantItem, setVariantItem] = useState<CartItemDetail | null>(null)
  const [variantProduct, setVariantProduct] = useState<ProductDetail | null>(null)
  const [variantLoading, setVariantLoading] = useState(false)
  const [variantUpdatingId, setVariantUpdatingId] = useState<number | null>(null)

  // Success modal + realtime payment tracking
  const [orderResult, setOrderResult] = useState<CreateOrderRes | null>(null)
  const [confirmedPaymentId, setConfirmedPaymentId] = useState<number | null>(null)

  useEffect(() => {
    if (!orderResult) return
    const controller = new AbortController()
    // The payment event has no ID, so verify the orders from this checkout.
    Promise.all(orderResult.orders.map(({ id }) =>
      http.get<OrderDetail>(`/orders/${id}`, { signal: controller.signal })
    )).then((responses) => {
      if (!controller.signal.aborted && isPaymentConfirmed(responses.map(({ data }) => data))) {
        setConfirmedPaymentId(orderResult.paymentId)
      }
    }).catch(() => { /* Payment can still be checked from the order history. */ })
    return () => controller.abort()
  }, [orderResult, lastPaymentSuccessAt, paymentConnected])

  useEffect(() => {
    void fetchCart()
  }, [fetchCart])

  useEffect(() => {
    if (user) {
      setReceiverName((prev) => prev || user.name || '')
      setReceiverPhone((prev) => prev || user.phoneNumber || '')
    }
  }, [user])

  const allItemIds = useMemo(
    () => groups.flatMap((g) => g.cartItems.map((item) => item.id)),
    [groups]
  )

  useEffect(() => {
    if (allItemIds.length === 0) {
      hasInitializedSelectionRef.current = false
      setSelectedIds(new Set())
      return
    }
    const validSet = new Set(allItemIds)
    if (!hasInitializedSelectionRef.current) {
      hasInitializedSelectionRef.current = true
      setSelectedIds(new Set(allItemIds))
      return
    }
    setSelectedIds((prev) => {
      const next = new Set<number>()
      for (const id of prev) {
        if (validSet.has(id)) next.add(id)
      }
      return next
    })
  }, [allItemIds])

  const allSelected = allItemIds.length > 0 && allItemIds.every((id) => selectedIds.has(id))

  const toggleAll = () => {
    if (allSelected) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(allItemIds))
    }
  }

  const toggleShop = (shopItemIds: number[]) => {
    const shopAllSelected = shopItemIds.every((id) => selectedIds.has(id))
    setSelectedIds((prev) => {
      const next = new Set(prev)
      for (const id of shopItemIds) {
        if (shopAllSelected) next.delete(id)
        else next.add(id)
      }
      return next
    })
  }

  const toggleItem = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const selectedShopGroups = useMemo(
    () => groups.filter((g) => g.cartItems.some((item) => selectedIds.has(item.id))),
    [groups, selectedIds]
  )

  useEffect(() => {
    if (selectedShopGroups.length < 2 && usePerShopReceiver) {
      setUsePerShopReceiver(false)
    }
  }, [selectedShopGroups.length, usePerShopReceiver])

  const togglePerShopReceiver = (checked: boolean) => {
    setUsePerShopReceiver(checked)
    if (checked) {
      setShopReceivers((prev) => {
        const next: Record<number, OrderReceiver> = { ...prev }
        for (const group of selectedShopGroups) {
          if (!next[group.shop.id]) {
            next[group.shop.id] = {
              name: receiverName,
              phone: receiverPhone,
              address: receiverAddress
            }
          }
        }
        return next
      })
    }
  }

  const updateShopReceiverField = (
    shopId: number,
    field: keyof OrderReceiver,
    value: string
  ) => {
    setShopReceivers((prev) => {
      const base = prev[shopId] ?? {
        name: receiverName,
        phone: receiverPhone,
        address: receiverAddress
      }
      return {
        ...prev,
        [shopId]: { ...base, [field]: value }
      }
    })
  }

  const openVariantModal = async (item: CartItemDetail) => {
    const productId = item.sku.product.id
    setVariantItem(item)
    const cached = productDetailCacheRef.current.get(productId)
    if (cached) {
      setVariantProduct(cached)
      setVariantLoading(false)
      return
    }
    setVariantProduct(null)
    setVariantLoading(true)
    try {
      const res = await http.get<ProductDetail>(`/products/${productId}`)
      productDetailCacheRef.current.set(productId, res.data)
      setVariantProduct(res.data)
    } catch (err) {
      toast.error(getApiErrorMessage(err, t('cart.loadVariantsFailed'), lang))
      setVariantItem(null)
    } finally {
      setVariantLoading(false)
    }
  }

  const handleSelectVariantSku = async (nextSku: SKU) => {
    if (!variantItem || nextSku.id === variantItem.skuId || nextSku.stock <= 0) return
    const nextQty = Math.min(variantItem.quantity, nextSku.stock)
    setVariantUpdatingId(nextSku.id)
    try {
      await updateCartItem(variantItem.id, nextSku.id, nextQty)
      if (nextQty < variantItem.quantity) {
        toast.info(
          t('cart.variantUpdatedClamped', { sku: nextSku.value, qty: nextQty })
        )
      } else {
        toast.success(t('cart.variantUpdated', { sku: nextSku.value }))
      }
      setVariantItem(null)
    } catch (err) {
      toast.error(getApiErrorMessage(err, t('cart.variantUpdateFailed'), lang))
    } finally {
      setVariantUpdatingId(null)
    }
  }

  const { selectedCount, selectedQuantity, selectedTotal, hasZeroPriceItem } = useMemo(() => {
    let count = 0
    let qty = 0
    let total = 0
    let zero = false
    for (const group of groups) {
      for (const item of group.cartItems) {
        if (!selectedIds.has(item.id)) continue
        count++
        qty += item.quantity
        total += item.sku.price * item.quantity
        if (item.sku.price === 0) zero = true
      }
    }
    return { selectedCount: count, selectedQuantity: qty, selectedTotal: total, hasZeroPriceItem: zero }
  }, [groups, selectedIds])

  const handleQuantityChange = async (cartItemId: number, skuId: number, nextQty: number) => {
    if (nextQty < 1) return
    setBusyItemId(cartItemId)
    try {
      await updateCartItem(cartItemId, skuId, nextQty)
    } catch (err) {
      toast.error(getApiErrorMessage(err, t('cart.updateQtyFailed'), lang))
    } finally {
      setBusyItemId(null)
    }
  }

  const handleDeleteSingle = async (cartItemId: number) => {
    setBusyItemId(cartItemId)
    try {
      await removeCartItems([cartItemId])
      toast.success(t('cart.removedOne'))
    } catch (err) {
      toast.error(getApiErrorMessage(err, t('cart.removeOneFailed'), lang))
    } finally {
      setBusyItemId(null)
    }
  }

  const handleDeleteSelected = async () => {
    const ids = Array.from(selectedIds)
    if (ids.length === 0) return
    setIsDeletingBulk(true)
    try {
      await removeCartItems(ids)
      setSelectedIds(new Set())
      toast.success(t('cart.removedMany', { count: ids.length }))
    } catch (err) {
      toast.error(getApiErrorMessage(err, t('cart.removeManyFailed'), lang))
    } finally {
      setIsDeletingBulk(false)
    }
  }

  const handleCheckout = async (e: FormEvent) => {
    e.preventDefault()
    if (selectedCount === 0) {
      toast.warning(t('cart.selectMinOne'))
      return
    }

    const payload: CreateOrderShopPayload[] = []
    if (usePerShopReceiver && selectedShopGroups.length >= 2) {
      for (const group of selectedShopGroups) {
        const raw = shopReceivers[group.shop.id] ?? {
          name: receiverName,
          phone: receiverPhone,
          address: receiverAddress
        }
        const sName = raw.name.trim()
        const sPhone = raw.phone.trim()
        const sAddress = raw.address.trim()
        if (!sName || sPhone.length < 9 || sPhone.length > 20 || !sAddress) {
          toast.warning(t('cart.invalidShopReceiver', { shop: group.shop.name }))
          return
        }
        const ids = group.cartItems.filter((item) => selectedIds.has(item.id)).map((item) => item.id)
        if (ids.length > 0) {
          payload.push({
            shopId: group.shop.id,
            receiver: { name: sName, phone: sPhone, address: sAddress },
            cartItemIds: ids
          })
        }
      }
    } else {
      const name = receiverName.trim()
      const phone = receiverPhone.trim()
      const address = receiverAddress.trim()

      if (!name) {
        toast.warning(t('cart.enterReceiverName'))
        return
      }
      if (phone.length < 9 || phone.length > 20) {
        toast.warning(t('cart.invalidPhoneRange'))
        return
      }
      if (!address) {
        toast.warning(t('cart.enterAddress'))
        return
      }

      for (const group of selectedShopGroups) {
        const ids = group.cartItems.filter((item) => selectedIds.has(item.id)).map((item) => item.id)
        if (ids.length > 0) {
          payload.push({
            shopId: group.shop.id,
            receiver: { name, phone, address },
            cartItemIds: ids
          })
        }
      }
    }

    setIsSubmitting(true)
    try {
      const res = await http.post<CreateOrderRes>('/orders', payload)
      setOrderResult(res.data)
      setSelectedIds(new Set())
      await fetchCart()
      toast.success(t('cart.orderCreatedSuccess'))
    } catch (err) {
      toast.error(getApiErrorMessage(err, t('cart.orderCreatedFailed'), lang))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-extrabold tracking-tight text-stone-900">
            <ShoppingCart className="h-6 w-6 text-orange-600" />
            {t('cart.title')}
          </h1>
          <p className="mt-0.5 text-sm text-stone-500">
            {allItemIds.length > 0
              ? t('cart.subtitleHasItems', { count: allItemIds.length, shops: groups.length })
              : t('cart.subtitleEmpty')}
          </p>
        </div>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-orange-600 hover:underline"
        >
          {t('cart.continueShopping')}
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {isLoading && groups.length === 0 ? (
        <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 rounded-3xl border border-stone-200 bg-white">
          <Loader2 className="h-7 w-7 animate-spin text-orange-600" />
          <p className="text-sm text-stone-500">{t('cart.loading')}</p>
        </div>
      ) : error && groups.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-red-200 bg-white px-6 py-14 text-center">
          <p className="text-sm font-medium text-red-700">{error}</p>
          <button
            type="button"
            onClick={() => void fetchCart()}
            className="rounded-xl bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700"
          >
            {t('common.retry')}
          </button>
        </div>
      ) : groups.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-4 rounded-3xl border border-stone-200/80 bg-white px-6 py-16 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-orange-50 text-orange-500">
            <ShoppingBag className="h-8 w-8" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-stone-900">{t('cart.emptyTitle')}</h2>
            <p className="text-sm text-stone-500">{t('cart.emptyDesc')}</p>
          </div>
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-orange-700"
          >
            {t('cart.exploreProducts')}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* Left: Shop-grouped cart items */}
          <div className="space-y-4 lg:col-span-8">
            {/* Select all toolbar */}
            <div className="flex items-center justify-between rounded-2xl border border-stone-200/80 bg-white px-4 py-3">
              <label className="flex items-center gap-3 text-sm font-semibold text-stone-800">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleAll}
                  className="h-4.5 w-4.5 rounded border-stone-300 accent-orange-600"
                />
                {t('cart.selectAll', { count: allItemIds.length })}
              </label>

              {selectedCount > 0 && (
                <button
                  type="button"
                  disabled={isDeletingBulk}
                  onClick={() => void handleDeleteSelected()}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                >
                  {isDeletingBulk ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                  {t('cart.deleteSelected', { count: selectedCount })}
                </button>
              )}
            </div>

            {/* Shop Cards */}
            {groups.map((group) => {
              const shopItemIds = group.cartItems.map((i) => i.id)
              const shopChecked = shopItemIds.every((id) => selectedIds.has(id))

              return (
                <section
                  key={group.shop.id}
                  className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 bg-stone-50/70 px-4 py-3">
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={shopChecked}
                        onChange={() => toggleShop(shopItemIds)}
                        className="h-4.5 w-4.5 rounded border-stone-300 accent-orange-600"
                      />
                      <Store className="h-4 w-4 text-orange-600" />
                      <Link
                        to={`/?createdById=${group.shop.id}&shopName=${encodeURIComponent(group.shop.name)}`}
                        className="text-sm font-bold text-stone-900 transition hover:text-orange-600"
                      >
                        {group.shop.name}
                      </Link>
                      <span className="text-xs text-stone-400">#{group.shop.id}</span>
                    </div>
                    {user?.id !== group.shop.id && (
                      <Link
                        to={`/chat?to=${group.shop.id}&name=${encodeURIComponent(group.shop.name)}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs font-semibold text-stone-600 transition hover:border-orange-300 hover:text-orange-700"
                      >
                        <MessageCircle className="h-3.5 w-3.5 text-orange-600" />
                        {t('chat.chatWithShop')}
                      </Link>
                    )}
                  </div>

                  <div className="divide-y divide-stone-100">
                    {group.cartItems.map((item) => {
                      const checked = selectedIds.has(item.id)
                      const busy = busyItemId === item.id
                      const prodName = getLocalizedProductName(
                        item.sku.product.name,
                        item.sku.product.productTranslations,
                        lang
                      )
                      const thumb = getValidImageUrl(item.sku.image) ?? item.sku.product.images[0]
                      const lineTotal = item.sku.price * item.quantity

                      return (
                        <div
                          key={item.id}
                          className={`flex flex-col gap-4 p-4 transition sm:flex-row sm:items-center ${
                            checked ? 'bg-orange-50/20' : ''
                          }`}
                        >
                          <div className="flex min-w-0 flex-1 items-start gap-3">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleItem(item.id)}
                              className="mt-1 h-4.5 w-4.5 shrink-0 rounded border-stone-300 accent-orange-600"
                            />
                            <Link to={`/products/${item.sku.product.id}`} className="shrink-0">
                              <ProductImage
                                src={thumb}
                                alt={prodName}
                                seed={item.sku.product.id}
                                compact
                                className="h-18 w-18 ring-1 ring-stone-200/70"
                                roundedClass="rounded-xl"
                              />
                            </Link>
                            <div className="min-w-0 flex-1 space-y-1">
                              <Link
                                to={`/products/${item.sku.product.id}`}
                                className="line-clamp-2 text-sm font-semibold text-stone-900 transition hover:text-orange-600"
                              >
                                {prodName}
                              </Link>
                              <div className="flex flex-wrap items-center gap-2">
                                {item.sku.product.variants.length > 0 ? (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => void openVariantModal(item)}
                                    title={t('cart.changeVariant')}
                                    className="inline-flex items-center gap-1 rounded-md border border-stone-200 bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-700 transition hover:border-orange-300 hover:bg-orange-50 hover:text-orange-700 disabled:opacity-50"
                                  >
                                    <span>{t('cart.variantLabel', { value: item.sku.value })}</span>
                                    <ChevronDown className="h-3 w-3" />
                                  </button>
                                ) : (
                                  <span className="rounded-md bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-600">
                                    {t('cart.variantLabel', { value: item.sku.value })}
                                  </span>
                                )}
                                <span className="text-xs text-stone-400">
                                  {t('cart.stockLabel', { stock: item.sku.stock })}
                                </span>
                              </div>
                              <div className="text-xs text-stone-500">
                                {t('cart.unitPrice')}{' '}
                                <span className="font-semibold text-stone-800">
                                  {formatCurrency(item.sku.price, lang)}
                                </span>
                                {item.sku.price === 0 && (
                                  <span className="ml-1 text-amber-700">
                                    {t('cart.sampleSkuPrice')}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-4 pl-7 sm:justify-end sm:pl-0">
                            {/* Stepper */}
                            <div className="inline-flex items-center overflow-hidden rounded-lg border border-stone-200 bg-white">
                              <button
                                type="button"
                                disabled={busy || item.quantity <= 1}
                                onClick={() =>
                                  void handleQuantityChange(item.id, item.skuId, item.quantity - 1)
                                }
                                aria-label={t('cart.decrease')}
                                className="flex h-8 w-8 items-center justify-center text-stone-600 hover:bg-stone-100 disabled:opacity-40"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="flex h-8 w-10 items-center justify-center border-x border-stone-200 text-xs font-bold text-stone-900">
                                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : item.quantity}
                              </span>
                              <button
                                type="button"
                                disabled={busy || item.quantity >= item.sku.stock}
                                onClick={() =>
                                  void handleQuantityChange(item.id, item.skuId, item.quantity + 1)
                                }
                                aria-label={t('cart.increase')}
                                className="flex h-8 w-8 items-center justify-center text-stone-600 hover:bg-stone-100 disabled:opacity-40"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>

                            <div className="w-28 text-right text-sm font-extrabold text-orange-600">
                              {formatCurrency(lineTotal, lang)}
                            </div>

                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleDeleteSingle(item.id)}
                              aria-label={t('cart.removeItem')}
                              className="rounded-lg p-1.5 text-stone-400 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </section>
              )
            })}
          </div>

          {/* Right: Sticky Checkout Form */}
          <aside className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-xs lg:sticky lg:top-22 lg:col-span-4">
            <h2 className="mb-4 text-base font-bold text-stone-900">{t('cart.checkoutTitle')}</h2>

            <form onSubmit={(e) => void handleCheckout(e)} className="space-y-4">
              {selectedShopGroups.length >= 2 && (
                <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-xs font-semibold text-stone-700">
                  <input
                    type="checkbox"
                    checked={usePerShopReceiver}
                    onChange={(e) => togglePerShopReceiver(e.target.checked)}
                    className="h-4 w-4 rounded border-stone-300 accent-orange-600"
                  />
                  <span>{t('cart.perShopReceiverToggle')}</span>
                </label>
              )}

              {usePerShopReceiver && selectedShopGroups.length >= 2 ? (
                <div className="space-y-3">
                  {selectedShopGroups.map((group) => {
                    const rec = shopReceivers[group.shop.id] ?? {
                      name: receiverName,
                      phone: receiverPhone,
                      address: receiverAddress
                    }
                    return (
                      <div
                        key={group.shop.id}
                        className="space-y-2.5 rounded-2xl border border-stone-200 bg-stone-50/60 p-3.5"
                      >
                        <p className="flex items-center gap-1.5 text-xs font-bold text-stone-800">
                          <Store className="h-3.5 w-3.5 text-orange-600" />
                          {t('cart.receiverForShop', { shop: group.shop.name })}
                        </p>
                        <input
                          type="text"
                          required
                          value={rec.name}
                          onChange={(e) =>
                            updateShopReceiverField(group.shop.id, 'name', e.target.value)
                          }
                          placeholder={t('cart.receiverNamePlaceholder')}
                          className="h-9 w-full rounded-xl border border-stone-200 bg-white px-3 text-xs text-stone-900 focus:border-orange-500 focus:outline-none"
                        />
                        <input
                          type="tel"
                          required
                          minLength={9}
                          maxLength={20}
                          value={rec.phone}
                          onChange={(e) =>
                            updateShopReceiverField(group.shop.id, 'phone', e.target.value)
                          }
                          placeholder={t('cart.receiverPhonePlaceholder')}
                          className="h-9 w-full rounded-xl border border-stone-200 bg-white px-3 text-xs text-stone-900 focus:border-orange-500 focus:outline-none"
                        />
                        <textarea
                          required
                          rows={2}
                          value={rec.address}
                          onChange={(e) =>
                            updateShopReceiverField(group.shop.id, 'address', e.target.value)
                          }
                          placeholder={t('cart.receiverAddressPlaceholder')}
                          className="w-full rounded-xl border border-stone-200 bg-white p-2.5 text-xs text-stone-900 focus:border-orange-500 focus:outline-none"
                        />
                      </div>
                    )
                  })}
                </div>
              ) : (
                <>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-stone-600">
                      {t('cart.receiverName')}
                    </label>
                    <div className="relative">
                      <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                      <input
                        type="text"
                        required
                        value={receiverName}
                        onChange={(e) => setReceiverName(e.target.value)}
                        placeholder={t('cart.receiverNamePlaceholder')}
                        className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 pl-9 pr-3 text-sm text-stone-900 focus:border-orange-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/15"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-stone-600">
                      {t('cart.receiverPhone')}
                    </label>
                    <div className="relative">
                      <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                      <input
                        type="tel"
                        required
                        minLength={9}
                        maxLength={20}
                        value={receiverPhone}
                        onChange={(e) => setReceiverPhone(e.target.value)}
                        placeholder={t('cart.receiverPhonePlaceholder')}
                        className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 pl-9 pr-3 text-sm text-stone-900 focus:border-orange-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/15"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-stone-600">
                      {t('cart.receiverAddress')}
                    </label>
                    <div className="relative">
                      <MapPin className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-stone-400" />
                      <textarea
                        required
                        rows={3}
                        value={receiverAddress}
                        onChange={(e) => setReceiverAddress(e.target.value)}
                        placeholder={t('cart.receiverAddressPlaceholder')}
                        className="w-full rounded-xl border border-stone-200 bg-stone-50 py-2.5 pl-9 pr-3 text-sm text-stone-900 focus:border-orange-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/15"
                      />
                    </div>
                  </div>
                </>
              )}

              <div className="space-y-2 border-t border-stone-100 pt-4 text-sm">
                <div className="flex justify-between text-stone-600">
                  <span>{t('cart.selectedLabel')}</span>
                  <span className="font-semibold text-stone-900">
                    {t('cart.selectedValue', { count: selectedCount, qty: selectedQuantity })}
                  </span>
                </div>
                <div className="flex items-baseline justify-between pt-1">
                  <span className="font-bold text-stone-900">{t('cart.totalPayment')}</span>
                  <span className="text-xl font-extrabold text-orange-600">
                    {formatCurrency(selectedTotal, lang)}
                  </span>
                </div>
                {hasZeroPriceItem && (
                  <p className="text-[11px] leading-relaxed text-amber-700">
                    {t('cart.zeroPriceWarning')}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={isSubmitting || selectedCount === 0}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-orange-600 text-sm font-bold text-white shadow-md shadow-orange-600/20 transition hover:bg-orange-700 disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {t('cart.creatingOrder')}
                  </>
                ) : (
                  <>{t('cart.placeOrder', { count: selectedCount })}</>
                )}
              </button>
            </form>
          </aside>
        </div>
      )}

      {/* Variant Switcher Modal */}
      {variantItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="relative max-h-[85vh] w-full max-w-md overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setVariantItem(null)}
              aria-label={t('common.close')}
              className="absolute right-4 top-4 rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
            >
              <X className="h-4 w-4" />
            </button>

            <h2 className="text-base font-extrabold text-stone-900">
              {t('cart.changeVariantTitle')}
            </h2>
            <p className="mt-0.5 truncate text-xs text-stone-500">
              {getLocalizedProductName(
                variantItem.sku.product.name,
                variantItem.sku.product.productTranslations,
                lang
              )}
            </p>

            {variantLoading || !variantProduct ? (
              <div className="flex min-h-36 items-center justify-center">
                <Loader2 className="h-6 w-6 animate-spin text-orange-600" />
              </div>
            ) : (
              <div className="mt-4 space-y-2">
                {variantProduct.skus.map((sku) => {
                  const isCurrent = sku.id === variantItem.skuId
                  const existsElsewhere = groups.some((g) =>
                    g.cartItems.some((c) => c.id !== variantItem.id && c.skuId === sku.id)
                  )
                  const outOfStock = sku.stock <= 0
                  const disabled = isCurrent || existsElsewhere || outOfStock || variantUpdatingId !== null
                  const skuThumb =
                    getValidImageUrl(sku.image) ?? variantProduct.images?.[0] ?? null

                  return (
                    <button
                      key={sku.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => void handleSelectVariantSku(sku)}
                      className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition ${
                        isCurrent
                          ? 'border-orange-500 bg-orange-50/70'
                          : disabled
                            ? 'border-stone-200 bg-stone-50 opacity-55'
                            : 'border-stone-200 bg-white hover:border-orange-300 hover:bg-orange-50/30'
                      }`}
                    >
                      <ProductImage
                        src={skuThumb}
                        alt={sku.value}
                        seed={sku.id}
                        compact
                        className="h-12 w-12 shrink-0"
                        roundedClass="rounded-xl"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-bold text-stone-900">{sku.value}</span>
                          {isCurrent && (
                            <span className="inline-flex items-center gap-0.5 rounded-md bg-orange-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                              <Check className="h-3 w-3" />
                              {t('cart.currentVariant')}
                            </span>
                          )}
                          {existsElsewhere && (
                            <span className="rounded-md bg-stone-200 px-1.5 py-0.5 text-[10px] font-semibold text-stone-700">
                              {t('cart.alreadyInCart')}
                            </span>
                          )}
                          {outOfStock && (
                            <span className="rounded-md bg-red-50 px-1.5 py-0.5 text-[10px] font-semibold text-red-700">
                              {t('cart.outOfStockShort')}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-stone-500">
                          {formatCurrency(sku.price, lang)} · {t('cart.stockLabel', { stock: sku.stock })}
                        </p>
                      </div>
                      {variantUpdatingId === sku.id && (
                        <Loader2 className="h-4 w-4 shrink-0 animate-spin text-orange-600" />
                      )}
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Order Created Success Modal */}
      {orderResult && (() => {
        const isPaidRealtime = confirmedPaymentId === orderResult.paymentId
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
            <div className="relative w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
              <button
                type="button"
                onClick={() => setOrderResult(null)}
                aria-label={t('common.close')}
                className="absolute right-4 top-4 rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="flex flex-col items-center text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                  <CheckCircle2 className="h-8 w-8" />
                </div>
                <h2 className="mt-4 text-xl font-extrabold text-stone-900">
                  {isPaidRealtime ? t('realtime.paymentConfirmedTitle') : t('cart.orderSuccessTitle')}
                </h2>
                <p className="mt-1 text-sm text-stone-500">
                  {isPaidRealtime
                    ? t('realtime.paymentConfirmedDesc')
                    : t('cart.orderSuccessDesc', { count: orderResult.orders.length })}
                </p>
                {!isPaidRealtime && paymentConnected && (
                  <span className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-600/20">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-500" />
                    {t('realtime.waitingPayment')}
                  </span>
                )}
              </div>

              <div className="mt-5 space-y-3 rounded-2xl bg-stone-50 p-4 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-stone-500">{t('cart.orderIds')}</span>
                  <span className="font-bold text-stone-900">
                    {orderResult.orders.map((o) => `#${o.id}`).join(', ')}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-stone-500">{t('cart.paymentId')}</span>
                  <span className="font-semibold text-stone-800">{orderResult.paymentId}</span>
                </div>
                <div className="flex items-center justify-between border-t border-stone-200 pt-3">
                  <span className="text-stone-500">{t('cart.transferContent')}</span>
                  <span className="rounded-lg bg-orange-100 px-2.5 py-1 font-mono text-sm font-bold text-orange-700">
                    DH{orderResult.paymentId}
                  </span>
                </div>
              </div>

              <div className="mt-6 flex gap-3">
                <button
                  type="button"
                  onClick={() => setOrderResult(null)}
                  className="flex-1 rounded-xl border border-stone-200 py-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-50"
                >
                  {t('cart.stayInCart')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOrderResult(null)
                    navigate(`/orders/payments/${orderResult.paymentId}`)
                  }}
                  className="flex-1 rounded-xl bg-orange-600 py-2.5 text-sm font-bold text-white hover:bg-orange-700"
                >
                  {t('payment.open')}
                </button>
              </div>
            </div>
          </div>
        )
      })()}
    </div>
  )
}
