import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import {
  ArrowLeft,
  Check,
  ChevronRight,
  ImagePlus,
  Info,
  Loader2,
  MessageCircle,
  MessageSquare,
  Minus,
  Package,
  Pencil,
  Plus,
  ShoppingCart,
  Store,
  Tag,
  Trash2,
  X,
  Zap
} from 'lucide-react'
import ImageUploadButton from '../components/ImageUploadButton'
import Pagination from '../components/Pagination'
import ProductImage from '../components/ProductImage'
import RelatedProducts from '../components/RelatedProducts'
import StarRating from '../components/StarRating'
import { useAuth } from '../contexts/AuthContext'
import { useCart } from '../contexts/CartContext'
import { useToast } from '../contexts/ToastContext'
import {
  formatCurrency,
  formatDate,
  getApiErrorMessage,
  getDiscountPercent,
  getInitials,
  getLocalizedName,
  getLocalizedProductDesc,
  getLocalizedProductName,
  getValidImageUrl
} from '../lib/format'
import { translateVariantAxis, useI18n } from '../lib/i18n'
import http from '../lib/http'
import type { MediaType, PaginatedRes, ProductDetail, Review, SKU, Variant } from '../types/api'

function findOptionsForSkuValue(variants: Variant[], skuValue: string): string[] | null {
  if (variants.length === 0) return []
  const combos = variants
    .map((v) => v.options)
    .reduce<string[][]>(
      (acc, opts) => acc.flatMap((prefix) => opts.map((o) => [...prefix, o])),
      [[]]
    )
  return combos.find((c) => c.join('-') === skuValue) ?? null
}

export default function ProductDetailPage() {
  const { productId } = useParams<{ productId: string }>()
  return <ProductDetailView key={productId} productId={Number(productId)} />
}

function ProductDetailView({ productId: numericId }: { productId: number }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const requestedSkuId = Number(searchParams.get('sku'))
  const { user, isAuthenticated } = useAuth()
  const { lang, t } = useI18n()
  const { addToCart } = useCart()
  const toast = useToast()

  const [product, setProduct] = useState<ProductDetail | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [selectedOptions, setSelectedOptions] = useState<string[]>([])
  const [activeImage, setActiveImage] = useState<string | null>(null)
  const [quantity, setQuantity] = useState(1)
  const [isAdding, setIsAdding] = useState(false)
  const productReqIdRef = useRef(0)

  // Reviews
  const [reviews, setReviews] = useState<Review[]>([])
  const [reviewPage, setReviewPage] = useState(1)
  const [reviewTotal, setReviewTotal] = useState(0)
  const [reviewTotalPages, setReviewTotalPages] = useState(1)
  const [reviewsLoading, setReviewsLoading] = useState(false)
  const [failedAvatars, setFailedAvatars] = useState<Record<number, boolean>>({})

  // Edit review modal
  const [editingReview, setEditingReview] = useState<Review | null>(null)
  const [editRating, setEditRating] = useState(5)
  const [editContent, setEditContent] = useState('')
  const [editMediaUrl, setEditMediaUrl] = useState('')
  const [editMediaType, setEditMediaType] = useState<MediaType>('IMAGE')
  const [editMedias, setEditMedias] = useState<Array<{ url: string; type: MediaType }>>([])
  const [savingReview, setSavingReview] = useState(false)

  const loadProduct = useCallback(async () => {
    const reqId = ++productReqIdRef.current
    if (!Number.isInteger(numericId) || numericId <= 0) {
      setError(t('product.invalidId'))
      setIsLoading(false)
      return
    }
    setIsLoading(true)
    setError(null)
    try {
      const res = await http.get<ProductDetail>(`/products/${numericId}`)
      if (productReqIdRef.current !== reqId) return
      const data = res.data
      setProduct(data)
      setQuantity(1)

      const requestedSku = data.skus.find((sku) => sku.id === requestedSkuId && sku.stock > 0)
      const initialSku = requestedSku ?? data.skus.find((sku) => sku.stock > 0) ?? data.skus[0]
      if (data.variants.length > 0) {
        const matchedParts = initialSku?.value
          ? findOptionsForSkuValue(data.variants, initialSku.value)
          : null
        if (matchedParts && matchedParts.length === data.variants.length) {
          setSelectedOptions(matchedParts)
        } else {
          setSelectedOptions(data.variants.map((v) => v.options[0] ?? ''))
        }
      } else {
        setSelectedOptions([])
      }

      const firstValid = data.images.map((u) => getValidImageUrl(u)).find(Boolean) ?? null
      setActiveImage(firstValid)
    } catch (err) {
      if (productReqIdRef.current !== reqId) return
      setError(getApiErrorMessage(err, t('product.loadError'), lang))
    } finally {
      if (productReqIdRef.current === reqId) {
        setIsLoading(false)
      }
    }
  }, [numericId, requestedSkuId, lang, t])

  const loadReviews = useCallback(async () => {
    if (!Number.isInteger(numericId) || numericId <= 0) return
    setReviewsLoading(true)
    try {
      const res = await http.get<PaginatedRes<Review>>(`/reviews/products/${numericId}`, {
        params: { page: reviewPage, limit: 10 }
      })
      setReviews(res.data.data)
      setReviewTotal(res.data.totalItems)
      setReviewTotalPages(Math.max(1, res.data.totalPages))
    } catch {
      // Leave reviews empty quietly
    } finally {
      setReviewsLoading(false)
    }
  }, [numericId, reviewPage])

  useEffect(() => {
    setReviewPage(1)
    void loadProduct()
  }, [loadProduct])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [numericId, requestedSkuId])

  useEffect(() => {
    void loadReviews()
  }, [loadReviews])

  const selectedSku: SKU | null = useMemo(() => {
    if (!product || product.skus.length === 0) return null
    if (product.variants.length === 0) return product.skus[0]
    if (selectedOptions.length !== product.variants.length || selectedOptions.some((o) => !o)) {
      return null
    }
    const targetValue = selectedOptions.join('-')
    return product.skus.find((sku) => sku.value === targetValue) ?? null
  }, [product, selectedOptions])

  // Update active image if selected SKU provides a valid image URL
  useEffect(() => {
    const skuImg = getValidImageUrl(selectedSku?.image)
    if (skuImg) {
      setActiveImage(skuImg)
    }
  }, [selectedSku?.image])

  // Clamp quantity to SKU stock
  useEffect(() => {
    if (selectedSku && selectedSku.stock > 0 && quantity > selectedSku.stock) {
      setQuantity(selectedSku.stock)
    }
  }, [selectedSku, quantity])

  const galleryUrls = useMemo(() => {
    if (!product) return []
    const set = new Set<string>()
    for (const img of product.images) {
      const valid = getValidImageUrl(img)
      if (valid) set.add(valid)
    }
    for (const sku of product.skus) {
      const valid = getValidImageUrl(sku.image)
      if (valid) set.add(valid)
    }
    return Array.from(set)
  }, [product])

  const averageRating = useMemo(() => {
    if (reviews.length === 0) return 0
    return reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
  }, [reviews])

  const ratingBreakdown = useMemo(() => {
    const counts = [0, 0, 0, 0, 0, 0]
    for (const r of reviews) {
      const idx = Math.min(5, Math.max(1, Math.round(r.rating)))
      counts[idx]++
    }
    return counts
  }, [reviews])

  const isOptionAvailable = (variantIdx: number, option: string): boolean => {
    if (!product) return true
    if (selectedOptions.length === product.variants.length && selectedOptions.every(Boolean)) {
      const candidate = [...selectedOptions]
      candidate[variantIdx] = option
      const target = candidate.join('-')
      const matched = product.skus.find((sku) => sku.value === target)
      if (matched) return matched.stock > 0
    }
    return product.skus.some((sku) => {
      if (sku.stock <= 0) return false
      const parts = findOptionsForSkuValue(product.variants, sku.value)
      if (!parts) return true
      return parts[variantIdx] === option
    })
  }

  const openEditReviewModal = (review: Review) => {
    setEditingReview(review)
    setEditRating(review.rating || 5)
    setEditContent(review.content)
    setEditMediaUrl('')
    setEditMediaType('IMAGE')
    setEditMedias(review.medias.map((m) => ({ url: m.url, type: m.type })))
  }

  const handleAddEditMedia = () => {
    const valid = getValidImageUrl(editMediaUrl)
    if (!valid) {
      toast.warning(t('product.invalidUrlWarn'))
      return
    }
    if (editMedias.some((m) => m.url === valid)) return
    setEditMedias((prev) => [...prev, { url: valid, type: editMediaType }])
    setEditMediaUrl('')
  }

  const handleSaveEditReview = async (e: FormEvent) => {
    e.preventDefault()
    if (!editingReview) return
    const content = editContent.trim()
    if (!content) {
      toast.warning(t('product.reviewContentRequired'))
      return
    }
    setSavingReview(true)
    try {
      await http.put(`/reviews/${editingReview.id}`, {
        productId: editingReview.productId,
        orderId: editingReview.orderId,
        rating: editRating,
        content,
        medias: editMedias
      })
      toast.success(t('product.reviewUpdated'))
      setEditingReview(null)
      await loadReviews()
    } catch (err) {
      toast.error(getApiErrorMessage(err, t('product.reviewUpdateFailed'), lang))
    } finally {
      setSavingReview(false)
    }
  }

  const handleSelectOption = (variantIdx: number, option: string) => {
    setSelectedOptions((prev) => {
      const next = [...prev]
      next[variantIdx] = option
      return next
    })
  }

  const handleCartAction = async (goToCart: boolean) => {
    if (!product) return
    if (!isAuthenticated) {
      toast.info(t('product.loginToCart'))
      navigate(`/login?redirect=${encodeURIComponent(location.pathname + location.search)}`)
      return
    }
    if (!selectedSku) {
      toast.warning(t('product.selectFullVariant'))
      return
    }
    if (selectedSku.stock <= 0) {
      toast.error(t('product.variantOutOfStock'))
      return
    }
    setIsAdding(true)
    try {
      await addToCart(selectedSku.id, quantity)
      toast.success(t('product.addedToCart', { qty: quantity, sku: selectedSku.value }))
      if (goToCart) {
        navigate('/cart')
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, t('product.addToCartFailed'), lang))
    } finally {
      setIsAdding(false)
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-5 w-48 animate-pulse rounded bg-stone-200" />
        <div className="grid grid-cols-1 gap-8 rounded-3xl border border-stone-200 bg-white p-6 lg:grid-cols-12">
          <div className="aspect-square animate-pulse rounded-2xl bg-stone-100 lg:col-span-5" />
          <div className="space-y-4 lg:col-span-7">
            <div className="h-6 w-1/3 animate-pulse rounded bg-stone-100" />
            <div className="h-9 w-3/4 animate-pulse rounded bg-stone-100" />
            <div className="h-20 w-full animate-pulse rounded-2xl bg-orange-50/70" />
            <div className="h-12 w-2/3 animate-pulse rounded-xl bg-stone-100" />
          </div>
        </div>
      </div>
    )
  }

  if (error || !product) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 rounded-3xl border border-stone-200 bg-white px-6 py-16 text-center">
        <p className="text-base font-semibold text-red-700">{error ?? t('product.notFound')}</p>
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-orange-700"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('common.backHome')}
        </Link>
      </div>
    )
  }

  const displayName = getLocalizedProductName(product.name, product.productTranslations, lang)
  const displayDesc = getLocalizedProductDesc(product.productTranslations, lang)
  const brandName = product.brand
    ? getLocalizedName(product.brand.name, product.brand.brandTranslations, lang)
    : null
  const discount = getDiscountPercent(product.basePrice, product.virtualPrice)
  const firstCategory = product.categories[0]
  const totalStock = product.skus.reduce((sum, s) => sum + s.stock, 0)
  const requestedSkuUnavailable = Number.isSafeInteger(requestedSkuId) && requestedSkuId > 0 &&
    !product.skus.some((sku) => sku.id === requestedSkuId && sku.stock > 0)

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-stone-500">
        <Link to="/" className="transition hover:text-orange-600">
          {t('nav.home')}
        </Link>
        {firstCategory && (
          <>
            <ChevronRight className="h-3.5 w-3.5 text-stone-400" />
            <Link
              to={`/?categories=${firstCategory.id}`}
              className="transition hover:text-orange-600"
            >
              {getLocalizedName(firstCategory.name, firstCategory.categoryTranslations, lang)}
            </Link>
          </>
        )}
        <ChevronRight className="h-3.5 w-3.5 text-stone-400" />
        <span className="truncate font-semibold text-stone-800">{displayName}</span>
      </nav>

      {/* Main Product Card */}
      <section className="grid grid-cols-1 gap-8 rounded-3xl border border-stone-200/80 bg-white p-5 shadow-xs sm:p-8 lg:grid-cols-12">
        {/* Left: Gallery */}
        <div className="space-y-3 lg:col-span-5">
          <div className="relative aspect-square overflow-hidden rounded-2xl border border-stone-100 bg-stone-50">
            <ProductImage
              src={activeImage ?? product.images[0]}
              alt={displayName}
              seed={product.id}
              className="h-full w-full"
            />
            {discount !== null && (
              <span className="absolute left-3.5 top-3.5 rounded-xl bg-orange-600 px-2.5 py-1 text-xs font-bold text-white shadow-sm">
                {t('product.discountBadge', { pct: discount })}
              </span>
            )}
          </div>

          {galleryUrls.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {galleryUrls.map((url) => (
                <button
                  key={url}
                  type="button"
                  onClick={() => setActiveImage(url)}
                  className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 transition ${
                    activeImage === url ? 'border-orange-600' : 'border-stone-200 hover:border-stone-300'
                  }`}
                >
                  <ProductImage src={url} alt={displayName} seed={product.id} compact className="h-full w-full" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Info & SKU Selector */}
        <div className="flex flex-col space-y-5 lg:col-span-7">
          <div className="space-y-2.5">
            {/* Brand & Categories */}
            <div className="flex flex-wrap items-center gap-2">
              {product.brand && (
                <Link
                  to={`/?brandIds=${product.brand.id}`}
                  className="inline-flex items-center gap-1 rounded-lg bg-orange-50 px-2.5 py-1 text-xs font-semibold text-orange-700 ring-1 ring-orange-200/80 transition hover:bg-orange-100"
                >
                  <Tag className="h-3 w-3" />
                  {brandName}
                </Link>
              )}
              {product.categories.map((cat) => (
                <Link
                  key={cat.id}
                  to={`/?categories=${cat.id}`}
                  className="rounded-lg bg-stone-100 px-2.5 py-1 text-xs font-medium text-stone-600 transition hover:bg-stone-200"
                >
                  {getLocalizedName(cat.name, cat.categoryTranslations, lang)}
                </Link>
              ))}
            </div>

            <h1 className="text-2xl font-extrabold tracking-tight text-stone-900 sm:text-3xl">
              {displayName}
            </h1>

            {/* Rating + SKU meta */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-stone-500">
              <div className="flex items-center gap-1.5">
                <StarRating value={averageRating} size="sm" />
                <span className="font-semibold text-stone-800">
                  {reviewTotal > 0 ? averageRating.toFixed(1) : '0.0'}
                </span>
                <span>{t('product.reviewsCount', { count: reviewTotal })}</span>
              </div>
              <span className="text-stone-300">|</span>
              <span>{t('product.codeLabel', { id: product.id })}</span>
              <span className="text-stone-300">|</span>
              <span>{t('product.totalStockLabel', { stock: totalStock })}</span>
            </div>
          </div>

          {requestedSkuUnavailable && (
            <p role="status" className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
              {t('product.reorderVariantUnavailable')}
            </p>
          )}

          {/* Price Panel */}
          <div className="rounded-2xl bg-gradient-to-r from-orange-50/90 to-amber-50/50 p-4 ring-1 ring-orange-200/60">
            {selectedSku ? (
              <div className="space-y-1">
                <div className="flex flex-wrap items-baseline gap-3">
                  <span className="text-3xl font-extrabold tracking-tight text-orange-600">
                    {formatCurrency(selectedSku.price, lang)}
                  </span>
                  {selectedSku.price === 0 && product.basePrice > 0 && (
                    <span className="text-sm font-semibold text-stone-600">
                      {t('product.listedPrice', { price: formatCurrency(product.basePrice, lang) })}
                    </span>
                  )}
                  {selectedSku.price > 0 && product.virtualPrice > selectedSku.price && (
                    <span className="text-sm text-stone-400 line-through">
                      {formatCurrency(product.virtualPrice, lang)}
                    </span>
                  )}
                </div>
                {selectedSku.price === 0 && (
                  <p className="flex items-center gap-1.5 text-xs text-amber-800/90">
                    <Info className="h-3.5 w-3.5 shrink-0" />
                    {t('product.zeroSkuNotice')}
                  </p>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-baseline gap-3">
                <span className="text-3xl font-extrabold tracking-tight text-orange-600">
                  {formatCurrency(product.basePrice, lang)}
                </span>
                {discount !== null && (
                  <>
                    <span className="text-sm text-stone-400 line-through">
                      {formatCurrency(product.virtualPrice, lang)}
                    </span>
                    <span className="rounded-md bg-orange-600 px-2 py-0.5 text-xs font-bold text-white">
                      -{discount}%
                    </span>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Interactive Variant Pickers */}
          {product.variants.length > 0 && (
            <div className="space-y-4">
              {product.variants.map((variant, vIdx) => (
                <div key={variant.value}>
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="font-bold uppercase tracking-wider text-stone-500">
                      {translateVariantAxis(variant.value, lang)}
                    </span>
                    {selectedOptions[vIdx] && (
                      <span className="font-semibold text-stone-800">{selectedOptions[vIdx]}</span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {variant.options.map((option) => {
                      const isSelected = selectedOptions[vIdx] === option
                      const hasStock = isOptionAvailable(vIdx, option)
                      return (
                        <button
                          key={option}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => handleSelectOption(vIdx, option)}
                          className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-medium transition ${
                            isSelected
                              ? 'border-orange-600 bg-orange-50 font-semibold text-orange-700 ring-1 ring-orange-600/20'
                              : hasStock
                                ? 'border-stone-200 bg-white text-stone-700 hover:border-orange-300 hover:bg-stone-50'
                                : 'border-dashed border-stone-200 bg-stone-50 text-stone-400'
                          }`}
                        >
                          {isSelected && <Check className="h-3.5 w-3.5 text-orange-600" />}
                          <span>{option}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Selected SKU summary & Quantity */}
          <div className="flex flex-wrap items-center gap-4 border-t border-stone-100 pt-4">
            <span className="text-sm font-semibold text-stone-700">{t('product.quantity')}</span>
            <div className="inline-flex items-center overflow-hidden rounded-xl border border-stone-200 bg-white">
              <button
                type="button"
                disabled={quantity <= 1}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label={t('product.decreaseQty')}
                className="flex h-10 w-10 items-center justify-center text-stone-600 transition hover:bg-stone-100 disabled:opacity-40"
              >
                <Minus className="h-4 w-4" />
              </button>
              <input
                type="number"
                min={1}
                max={selectedSku?.stock ?? 99}
                value={quantity}
                onChange={(e) => {
                  const val = Math.floor(Number(e.target.value))
                  if (!Number.isFinite(val) || val < 1) return
                  const cap = selectedSku ? Math.max(1, selectedSku.stock) : 99
                  setQuantity(Math.min(cap, val))
                }}
                className="h-10 w-14 border-x border-stone-200 text-center text-sm font-bold text-stone-900 focus:outline-none"
              />
              <button
                type="button"
                disabled={!selectedSku || quantity >= selectedSku.stock}
                onClick={() =>
                  setQuantity((q) => (selectedSku ? Math.min(selectedSku.stock, q + 1) : q + 1))
                }
                aria-label={t('product.increaseQty')}
                className="flex h-10 w-10 items-center justify-center text-stone-600 transition hover:bg-stone-100 disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            {selectedSku ? (
              <span
                className={`text-sm font-medium ${
                  selectedSku.stock > 0 ? 'text-emerald-700' : 'text-red-600'
                }`}
              >
                {selectedSku.stock > 0
                  ? t('product.inStock', { stock: selectedSku.stock, sku: selectedSku.value })
                  : t('product.outOfStock', { sku: selectedSku.value })}
              </span>
            ) : (
              <span className="text-sm text-stone-400">{t('product.selectVariantPrompt')}</span>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col gap-3 pt-1 sm:flex-row">
            <button
              type="button"
              disabled={isAdding || !selectedSku || selectedSku.stock <= 0}
              onClick={() => void handleCartAction(false)}
              className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl border-2 border-orange-600 bg-orange-50 px-5 text-sm font-bold text-orange-700 transition hover:bg-orange-100 disabled:opacity-50"
            >
              {isAdding ? (
                <Loader2 className="h-4.5 w-4.5 animate-spin" />
              ) : (
                <ShoppingCart className="h-4.5 w-4.5" />
              )}
              {t('product.addToCart')}
            </button>
            <button
              type="button"
              disabled={isAdding || !selectedSku || selectedSku.stock <= 0}
              onClick={() => void handleCartAction(true)}
              className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-orange-600 px-5 text-sm font-bold text-white shadow-md shadow-orange-600/20 transition hover:bg-orange-700 disabled:opacity-50"
            >
              <Zap className="h-4.5 w-4.5" />
              {t('product.buyNow')}
            </button>
          </div>

          {product.createdById && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-stone-200/80 bg-stone-50/70 px-4 py-3 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-stone-700">
                <Store className="h-4 w-4 text-orange-600" />
                {t('product.shopLabel', { id: product.createdById })}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to={`/?createdById=${product.createdById}`}
                  className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 font-semibold text-stone-700 transition hover:border-orange-300 hover:text-orange-700"
                >
                  <Store className="h-3.5 w-3.5" />
                  {t('product.viewShopProducts')}
                </Link>
                {user?.id !== product.createdById && (
                  <Link
                    to={`/chat?to=${product.createdById}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-orange-200 bg-orange-50 px-2.5 py-1.5 font-semibold text-orange-700 transition hover:bg-orange-100"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    {t('product.chatShop')}
                  </Link>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Description & Specs */}
      <section className="rounded-3xl border border-stone-200/80 bg-white p-6 sm:p-8">
        <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-stone-900">
          <Package className="h-5 w-5 text-orange-600" />
          {t('product.infoTitle')}
        </h2>
        <dl className="grid grid-cols-1 gap-3 rounded-2xl bg-stone-50 p-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-xs font-medium text-stone-400">{t('product.brandLabel')}</dt>
            <dd className="mt-0.5 font-semibold text-stone-900">{brandName ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-stone-400">{t('product.categoryLabel')}</dt>
            <dd className="mt-0.5 font-semibold text-stone-900">
              {product.categories
                .map((c) => getLocalizedName(c.name, c.categoryTranslations, lang))
                .join(', ') || '—'}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-stone-400">{t('product.skuCountLabel')}</dt>
            <dd className="mt-0.5 font-semibold text-stone-900">
              {t('product.skuUnit', { count: product.skus.length })}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-stone-400">{t('product.publishedAtLabel')}</dt>
            <dd className="mt-0.5 font-semibold text-stone-900">
              {product.publishedAt ? formatDate(product.publishedAt, false, lang) : '—'}
            </dd>
          </div>
        </dl>
        {displayDesc ? (
          <p className="mt-5 whitespace-pre-line text-sm leading-relaxed text-stone-700">
            {displayDesc}
          </p>
        ) : (
          <p className="mt-4 text-sm text-stone-500">
            {t('product.noDescription', { name: displayName, lang: lang.toUpperCase() })}
          </p>
        )}
      </section>

      {/* Reviews Section */}
      <section className="rounded-3xl border border-stone-200/80 bg-white p-6 sm:p-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <h2 className="flex items-center gap-2 text-lg font-bold text-stone-900">
            <MessageSquare className="h-5 w-5 text-orange-600" />
            {t('product.reviewsTitle', { count: reviewTotal })}
          </h2>
          <Link
            to="/orders?status=DELIVERED"
            className="text-xs font-semibold text-orange-600 hover:underline"
          >
            {t('product.writeFromDelivered')}
          </Link>
        </div>

        {/* Summary bar */}
        {reviewTotal > 0 && (
          <div className="mb-6 grid grid-cols-1 gap-6 rounded-2xl bg-amber-50/50 p-5 ring-1 ring-amber-200/60 md:grid-cols-12">
            <div className="flex flex-col items-center justify-center md:col-span-4 md:border-r md:border-amber-200/60">
              <div className="text-4xl font-extrabold text-stone-900">
                {averageRating.toFixed(1)}
                <span className="text-lg font-semibold text-stone-400">/5</span>
              </div>
              <div className="mt-1.5">
                <StarRating value={averageRating} size="md" />
              </div>
              <p className="mt-1 text-xs text-stone-500">
                {t('product.reviewTurns', { count: reviewTotal })}
              </p>
            </div>
            <div className="space-y-1.5 md:col-span-8">
              {[5, 4, 3, 2, 1].map((star) => {
                const count = ratingBreakdown[star]
                const pct = reviews.length > 0 ? Math.round((count / reviews.length) * 100) : 0
                return (
                  <div key={star} className="flex items-center gap-3 text-xs">
                    <span className="w-12 font-semibold text-stone-600">
                      {t('product.starLabel', { star })}
                    </span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-amber-100">
                      <div
                        className="h-full rounded-full bg-amber-400 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-8 text-right text-stone-500">{count}</span>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {reviewsLoading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-orange-600" />
          </div>
        ) : reviews.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-stone-200 bg-stone-50/60 px-6 py-10 text-center">
            <p className="text-sm font-medium text-stone-600">{t('product.noReviews')}</p>
            <p className="mt-1 text-xs text-stone-400">{t('product.noReviewsHint')}</p>
          </div>
        ) : (
          <>
            <div className="divide-y divide-stone-100">
              {reviews.map((review) => {
                const avatarUrl = getValidImageUrl(review.user.avatar)
                const canEdit = Boolean(user && review.userId === user.id && review.updateCount < 1)
                return (
                  <article key={review.id} className="flex gap-3.5 py-5 first:pt-0 last:pb-0">
                    {avatarUrl && !failedAvatars[review.id] ? (
                      <img
                        src={avatarUrl}
                        alt={review.user.name}
                        onError={() =>
                          setFailedAvatars((prev) => ({ ...prev, [review.id]: true }))
                        }
                        className="h-10 w-10 shrink-0 rounded-full object-cover ring-1 ring-stone-200"
                      />
                    ) : (
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-orange-100 text-xs font-bold text-orange-700">
                        {getInitials(review.user.name)}
                      </div>
                    )}
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-stone-900">{review.user.name}</p>
                          <StarRating value={review.rating} size="sm" />
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-stone-400">
                            {formatDate(review.createdAt, true, lang)}
                            {review.updateCount > 0 && t('product.editedTag')}
                          </span>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => openEditReviewModal(review)}
                              className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2 py-1 text-[11px] font-semibold text-stone-600 transition hover:border-orange-300 hover:text-orange-600"
                            >
                              <Pencil className="h-3 w-3" />
                              {t('common.edit')}
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="text-sm leading-relaxed text-stone-700">{review.content}</p>
                      {review.medias.length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {review.medias.map((media) => {
                            const valid = getValidImageUrl(media.url)
                            if (!valid) return null
                            if (media.type === 'VIDEO') {
                              return (
                                <a
                                  key={media.id}
                                  href={valid}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="rounded-lg bg-stone-100 px-3 py-1.5 text-xs font-medium text-orange-600 hover:underline"
                                >
                                  {t('product.viewVideo')}
                                </a>
                              )
                            }
                            return (
                              <a key={media.id} href={valid} target="_blank" rel="noreferrer">
                                <ProductImage
                                  src={valid}
                                  alt={t('product.reviewImageAlt')}
                                  seed={media.id}
                                  compact
                                  className="h-18 w-18 ring-1 ring-stone-200"
                                  roundedClass="rounded-xl"
                                />
                              </a>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>
            <Pagination
              page={reviewPage}
              totalPages={reviewTotalPages}
              onPageChange={setReviewPage}
            />
          </>
        )}
      </section>

      {firstCategory && <RelatedProducts productId={product.id} categoryId={firstCategory.id} />}

      {/* Edit Review Modal */}
      {editingReview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="relative w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setEditingReview(null)}
              aria-label={t('common.close')}
              className="absolute right-4 top-4 rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
            >
              <X className="h-4 w-4" />
            </button>

            <h2 className="text-lg font-extrabold text-stone-900">{t('product.editReviewTitle')}</h2>
            <p className="mt-0.5 text-xs text-stone-500">{t('product.editReviewOnceHint')}</p>

            <form onSubmit={(e) => void handleSaveEditReview(e)} className="mt-5 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-stone-600">
                  {t('product.ratingScoreLabel')}
                </label>
                <StarRating
                  value={editRating}
                  onChange={setEditRating}
                  size="lg"
                  showLabel
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-stone-600">
                  {t('product.contentLabel')}
                </label>
                <textarea
                  required
                  rows={4}
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 p-3 text-sm text-stone-900 focus:border-orange-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/15"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-stone-600">
                  {t('product.mediaLinksLabel')}
                </label>
                <div className="flex gap-2">
                  <select
                    value={editMediaType}
                    onChange={(e) => setEditMediaType(e.target.value as MediaType)}
                    className="h-9 rounded-xl border border-stone-200 bg-stone-50 px-2 text-xs font-semibold text-stone-700"
                  >
                    <option value="IMAGE">{t('product.mediaTypeImage')}</option>
                    <option value="VIDEO">{t('product.mediaTypeVideo')}</option>
                  </select>
                  <div className="relative flex-1">
                    <ImagePlus className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                    <input
                      type="text"
                      value={editMediaUrl}
                      onChange={(e) => setEditMediaUrl(e.target.value)}
                      placeholder="https://example.com/photo.jpg"
                      className="h-9 w-full rounded-xl border border-stone-200 bg-stone-50 pl-9 pr-3 text-xs focus:border-orange-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleAddEditMedia}
                    className="inline-flex h-9 items-center gap-1 rounded-xl border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-700 hover:bg-stone-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {t('common.add')}
                  </button>
                  <ImageUploadButton
                    multiple
                    compact
                    onUploaded={(urls) =>
                      setEditMedias((prev) => {
                        const existing = new Set(prev.map((m) => m.url))
                        const additions = urls
                          .filter((u) => !existing.has(u))
                          .map((url) => ({ url, type: 'IMAGE' as MediaType }))
                        return [...prev, ...additions]
                      })
                    }
                  />
                </div>
                {editMedias.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {editMedias.map((m) => (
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
                          onClick={() =>
                            setEditMedias((prev) => prev.filter((item) => item.url !== m.url))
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
                  onClick={() => setEditingReview(null)}
                  className="flex-1 rounded-xl border border-stone-200 py-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-50"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={savingReview}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-orange-600 py-2.5 text-sm font-bold text-white hover:bg-orange-700 disabled:opacity-50"
                >
                  {savingReview && <Loader2 className="h-4 w-4 animate-spin" />}
                  {t('product.saveChanges')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
