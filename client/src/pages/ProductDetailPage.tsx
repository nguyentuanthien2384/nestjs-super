import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Info,
  Loader2,
  MessageSquare,
  Minus,
  Package,
  Plus,
  ShoppingCart,
  Tag,
  Zap
} from 'lucide-react'
import Pagination from '../components/Pagination'
import ProductImage from '../components/ProductImage'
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
  getLocalizedProductDesc,
  getLocalizedProductName,
  getValidImageUrl
} from '../lib/format'
import http from '../lib/http'
import type { PaginatedRes, ProductDetail, Review, SKU } from '../types/api'

export default function ProductDetailPage() {
  const { productId } = useParams<{ productId: string }>()
  const navigate = useNavigate()
  const { isAuthenticated, lang } = useAuth()
  const { addToCart } = useCart()
  const toast = useToast()

  const [product, setProduct] = useState<ProductDetail | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [selectedOptions, setSelectedOptions] = useState<string[]>([])
  const [activeImage, setActiveImage] = useState<string | null>(null)
  const [quantity, setQuantity] = useState(1)
  const [isAdding, setIsAdding] = useState(false)

  // Reviews
  const [reviews, setReviews] = useState<Review[]>([])
  const [reviewPage, setReviewPage] = useState(1)
  const [reviewTotal, setReviewTotal] = useState(0)
  const [reviewTotalPages, setReviewTotalPages] = useState(1)
  const [reviewsLoading, setReviewsLoading] = useState(false)

  const numericId = Number(productId)

  const loadProduct = useCallback(async () => {
    if (!Number.isInteger(numericId) || numericId <= 0) {
      setError('Mã sản phẩm không hợp lệ.')
      setIsLoading(false)
      return
    }
    setIsLoading(true)
    setError(null)
    try {
      const res = await http.get<ProductDetail>(`/products/${numericId}`)
      const data = res.data
      setProduct(data)
      setQuantity(1)

      // Auto-select first in-stock SKU option combination, else first variant options
      const inStockSku = data.skus.find((s) => s.stock > 0) ?? data.skus[0]
      if (data.variants.length > 0) {
        const parts = inStockSku?.value ? inStockSku.value.split('-') : []
        if (parts.length === data.variants.length) {
          setSelectedOptions(parts)
        } else {
          setSelectedOptions(data.variants.map((v) => v.options[0] ?? ''))
        }
      } else {
        setSelectedOptions([])
      }

      const firstValid = data.images.map((u) => getValidImageUrl(u)).find(Boolean) ?? null
      setActiveImage(firstValid)
    } catch (err) {
      setError(getApiErrorMessage(err, 'Không thể tải chi tiết sản phẩm.'))
    } finally {
      setIsLoading(false)
    }
  }, [numericId])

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
  }, [loadProduct, lang])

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
    return product.skus.some((sku) => {
      if (sku.stock <= 0) return false
      const parts = sku.value.split('-')
      if (parts.length !== product.variants.length) return true
      return parts[variantIdx] === option
    })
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
      toast.info('Vui lòng đăng nhập để thêm sản phẩm vào giỏ hàng.')
      navigate(`/login?redirect=${encodeURIComponent(`/products/${product.id}`)}`)
      return
    }
    if (!selectedSku) {
      toast.warning('Vui lòng chọn đầy đủ phân loại sản phẩm.')
      return
    }
    if (selectedSku.stock <= 0) {
      toast.error('Phiên bản này hiện đã hết hàng.')
      return
    }
    setIsAdding(true)
    try {
      await addToCart(selectedSku.id, quantity)
      toast.success(`Đã thêm ${quantity} × ${selectedSku.value} vào giỏ hàng.`)
      if (goToCart) {
        navigate('/cart')
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể thêm vào giỏ hàng.'))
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
        <p className="text-base font-semibold text-red-700">{error ?? 'Không tìm thấy sản phẩm.'}</p>
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-orange-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Quay về trang chủ
        </Link>
      </div>
    )
  }

  const displayName = getLocalizedProductName(product.name, product.productTranslations, lang)
  const displayDesc = getLocalizedProductDesc(product.productTranslations, lang)
  const discount = getDiscountPercent(product.basePrice, product.virtualPrice)
  const firstCategory = product.categories[0]
  const totalStock = product.skus.reduce((sum, s) => sum + s.stock, 0)

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-stone-500">
        <Link to="/" className="transition hover:text-orange-600">
          Trang chủ
        </Link>
        {firstCategory && (
          <>
            <ChevronRight className="h-3.5 w-3.5 text-stone-400" />
            <Link
              to={`/?categories=${firstCategory.id}`}
              className="transition hover:text-orange-600"
            >
              {firstCategory.name}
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
                Giảm {discount}%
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
                  {product.brand.name}
                </Link>
              )}
              {product.categories.map((cat) => (
                <Link
                  key={cat.id}
                  to={`/?categories=${cat.id}`}
                  className="rounded-lg bg-stone-100 px-2.5 py-1 text-xs font-medium text-stone-600 transition hover:bg-stone-200"
                >
                  {cat.name}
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
                <span>({reviewTotal} đánh giá)</span>
              </div>
              <span className="text-stone-300">|</span>
              <span>Mã sản phẩm: #{product.id}</span>
              <span className="text-stone-300">|</span>
              <span>Tổng kho: {totalStock}</span>
            </div>
          </div>

          {/* Price Panel */}
          <div className="rounded-2xl bg-gradient-to-r from-orange-50/90 to-amber-50/50 p-4 ring-1 ring-orange-200/60">
            {selectedSku ? (
              <div className="space-y-1">
                <div className="flex flex-wrap items-baseline gap-3">
                  <span className="text-3xl font-extrabold tracking-tight text-orange-600">
                    {formatCurrency(selectedSku.price)}
                  </span>
                  {selectedSku.price === 0 && product.basePrice > 0 && (
                    <span className="text-sm font-semibold text-stone-600">
                      Giá niêm yết: {formatCurrency(product.basePrice)}
                    </span>
                  )}
                  {selectedSku.price > 0 && product.virtualPrice > selectedSku.price && (
                    <span className="text-sm text-stone-400 line-through">
                      {formatCurrency(product.virtualPrice)}
                    </span>
                  )}
                </div>
                {selectedSku.price === 0 && (
                  <p className="flex items-center gap-1.5 text-xs text-amber-800/90">
                    <Info className="h-3.5 w-3.5 shrink-0" />
                    Giá SKU mẫu trong database là 0 ₫ (đơn hàng tính theo giá SKU thực tế từ backend).
                  </p>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-baseline gap-3">
                <span className="text-3xl font-extrabold tracking-tight text-orange-600">
                  {formatCurrency(product.basePrice)}
                </span>
                {discount !== null && (
                  <>
                    <span className="text-sm text-stone-400 line-through">
                      {formatCurrency(product.virtualPrice)}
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
                      {variant.value}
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
            <span className="text-sm font-semibold text-stone-700">Số lượng</span>
            <div className="inline-flex items-center overflow-hidden rounded-xl border border-stone-200 bg-white">
              <button
                type="button"
                disabled={quantity <= 1}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Giảm số lượng"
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
                aria-label="Tăng số lượng"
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
                  ? `Còn ${selectedSku.stock} sản phẩm (${selectedSku.value})`
                  : `Hết hàng (${selectedSku.value})`}
              </span>
            ) : (
              <span className="text-sm text-stone-400">Chọn phân loại để xem tồn kho</span>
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
              Thêm vào giỏ hàng
            </button>
            <button
              type="button"
              disabled={isAdding || !selectedSku || selectedSku.stock <= 0}
              onClick={() => void handleCartAction(true)}
              className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-orange-600 px-5 text-sm font-bold text-white shadow-md shadow-orange-600/20 transition hover:bg-orange-700 disabled:opacity-50"
            >
              <Zap className="h-4.5 w-4.5" />
              Mua ngay
            </button>
          </div>
        </div>
      </section>

      {/* Description & Specs */}
      <section className="rounded-3xl border border-stone-200/80 bg-white p-6 sm:p-8">
        <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-stone-900">
          <Package className="h-5 w-5 text-orange-600" />
          Thông tin sản phẩm
        </h2>
        <dl className="grid grid-cols-1 gap-3 rounded-2xl bg-stone-50 p-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-xs font-medium text-stone-400">Thương hiệu</dt>
            <dd className="mt-0.5 font-semibold text-stone-900">{product.brand?.name ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-stone-400">Danh mục</dt>
            <dd className="mt-0.5 font-semibold text-stone-900">
              {product.categories.map((c) => c.name).join(', ') || '—'}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-stone-400">Số phiên bản SKU</dt>
            <dd className="mt-0.5 font-semibold text-stone-900">{product.skus.length} SKU</dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-stone-400">Ngày đăng bán</dt>
            <dd className="mt-0.5 font-semibold text-stone-900">
              {product.publishedAt ? formatDate(product.publishedAt, false) : '—'}
            </dd>
          </div>
        </dl>
        {displayDesc ? (
          <p className="mt-5 whitespace-pre-line text-sm leading-relaxed text-stone-700">
            {displayDesc}
          </p>
        ) : (
          <p className="mt-4 text-sm text-stone-500">
            Sản phẩm <strong className="text-stone-700">{displayName}</strong> chưa có bản mô tả chi
            tiết cho ngôn ngữ <span className="uppercase">{lang}</span>.
          </p>
        )}
      </section>

      {/* Reviews Section */}
      <section className="rounded-3xl border border-stone-200/80 bg-white p-6 sm:p-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <h2 className="flex items-center gap-2 text-lg font-bold text-stone-900">
            <MessageSquare className="h-5 w-5 text-orange-600" />
            Đánh giá sản phẩm ({reviewTotal})
          </h2>
          <Link
            to="/orders?status=DELIVERED"
            className="text-xs font-semibold text-orange-600 hover:underline"
          >
            Viết đánh giá từ đơn đã giao →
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
              <p className="mt-1 text-xs text-stone-500">{reviewTotal} lượt đánh giá</p>
            </div>
            <div className="space-y-1.5 md:col-span-8">
              {[5, 4, 3, 2, 1].map((star) => {
                const count = ratingBreakdown[star]
                const pct = reviews.length > 0 ? Math.round((count / reviews.length) * 100) : 0
                return (
                  <div key={star} className="flex items-center gap-3 text-xs">
                    <span className="w-10 font-semibold text-stone-600">{star} sao</span>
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
            <p className="text-sm font-medium text-stone-600">Chưa có đánh giá nào cho sản phẩm này.</p>
            <p className="mt-1 text-xs text-stone-400">
              Bạn có thể đánh giá sau khi đơn hàng chuyển sang trạng thái Đã giao.
            </p>
          </div>
        ) : (
          <>
            <div className="divide-y divide-stone-100">
              {reviews.map((review) => {
                const avatarUrl = getValidImageUrl(review.user.avatar)
                return (
                  <article key={review.id} className="flex gap-3.5 py-5 first:pt-0 last:pb-0">
                    {avatarUrl ? (
                      <img
                        src={avatarUrl}
                        alt={review.user.name}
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
                        <span className="text-xs text-stone-400">
                          {formatDate(review.createdAt)}
                          {review.updateCount > 0 && ' · Đã chỉnh sửa'}
                        </span>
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
                                  Xem video đính kèm
                                </a>
                              )
                            }
                            return (
                              <a key={media.id} href={valid} target="_blank" rel="noreferrer">
                                <ProductImage
                                  src={valid}
                                  alt="Ảnh đánh giá"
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
    </div>
  )
}
