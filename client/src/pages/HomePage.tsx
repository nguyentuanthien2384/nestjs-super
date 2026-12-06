import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import {
  ArrowRight,
  ExternalLink,
  Layers,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Tag,
  Truck,
  X
} from 'lucide-react'
import Pagination from '../components/Pagination'
import ProductImage from '../components/ProductImage'
import { useAuth } from '../contexts/AuthContext'
import {
  formatCurrency,
  getApiErrorMessage,
  getDiscountPercent,
  getLocalizedProductName
} from '../lib/format'
import http, { API_BASE_URL } from '../lib/http'
import type {
  Brand,
  Category,
  GetCategoriesRes,
  OrderBy,
  PaginatedRes,
  Product,
  SortBy
} from '../types/api'

const PAGE_LIMIT = 12

type SortOptionKey = 'newest' | 'price_asc' | 'price_desc' | 'sale'

const SORT_OPTIONS: Array<{ key: SortOptionKey; label: string; sortBy: SortBy; orderBy: OrderBy }> = [
  { key: 'newest', label: 'Mới nhất', sortBy: 'createdAt', orderBy: 'desc' },
  { key: 'sale', label: 'Bán chạy', sortBy: 'sale', orderBy: 'desc' },
  { key: 'price_asc', label: 'Giá thấp → cao', sortBy: 'price', orderBy: 'asc' },
  { key: 'price_desc', label: 'Giá cao → thấp', sortBy: 'price', orderBy: 'desc' }
]

function parseNumberList(values: string[]): number[] {
  return values
    .map((v) => Number(v))
    .filter((n) => Number.isInteger(n) && n > 0)
}

export default function HomePage() {
  const { lang } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()

  const [categories, setCategories] = useState<Category[]>([])
  const [brands, setBrands] = useState<Brand[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [totalItems, setTotalItems] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false)

  // Read filters directly from URL
  const page = Math.max(1, Number(searchParams.get('page')) || 1)
  const nameFilter = searchParams.get('name')?.trim() || ''
  const selectedCategories = useMemo(
    () => parseNumberList(searchParams.getAll('categories')),
    [searchParams]
  )
  const selectedBrands = useMemo(
    () => parseNumberList(searchParams.getAll('brandIds')),
    [searchParams]
  )
  const minPriceParam = searchParams.get('minPrice') ?? ''
  const maxPriceParam = searchParams.get('maxPrice') ?? ''
  const sortByParam = (searchParams.get('sortBy') as SortBy) || 'createdAt'
  const orderByParam = (searchParams.get('orderBy') as OrderBy) || 'desc'

  const [minPriceInput, setMinPriceInput] = useState(minPriceParam)
  const [maxPriceInput, setMaxPriceInput] = useState(maxPriceParam)

  useEffect(() => {
    setMinPriceInput(minPriceParam)
    setMaxPriceInput(maxPriceParam)
  }, [minPriceParam, maxPriceParam])

  const activeSortKey: SortOptionKey = useMemo(() => {
    const match = SORT_OPTIONS.find((s) => s.sortBy === sortByParam && s.orderBy === orderByParam)
    return match?.key ?? 'newest'
  }, [sortByParam, orderByParam])

  // Load categories & brands once per language change
  useEffect(() => {
    let active = true
    Promise.all([
      http.get<GetCategoriesRes>('/categories'),
      http.get<PaginatedRes<Brand>>('/brands', { params: { page: 1, limit: 50 } })
    ])
      .then(([catRes, brandRes]) => {
        if (!active) return
        setCategories(catRes.data.data)
        setBrands(brandRes.data.data)
      })
      .catch(() => {
        // Non-blocking: storefront still renders products
      })
    return () => {
      active = false
    }
  }, [lang])

  const duplicateBrandNames = useMemo(() => {
    const counts = new Map<string, number>()
    for (const b of brands) {
      counts.set(b.name.toLowerCase(), (counts.get(b.name.toLowerCase()) ?? 0) + 1)
    }
    return counts
  }, [brands])

  const fetchProducts = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const minVal = Number(minPriceParam)
      const maxVal = Number(maxPriceParam)
      const res = await http.get<PaginatedRes<Product>>('/products', {
        params: {
          page,
          limit: PAGE_LIMIT,
          name: nameFilter || undefined,
          categories: selectedCategories.length > 0 ? selectedCategories : undefined,
          brandIds: selectedBrands.length > 0 ? selectedBrands : undefined,
          minPrice: Number.isFinite(minVal) && minVal > 0 ? minVal : undefined,
          maxPrice: Number.isFinite(maxVal) && maxVal > 0 ? maxVal : undefined,
          sortBy: sortByParam,
          orderBy: orderByParam
        }
      })
      setProducts(res.data.data)
      setTotalItems(res.data.totalItems)
      setTotalPages(Math.max(1, res.data.totalPages))
    } catch (err) {
      setError(getApiErrorMessage(err, 'Không thể tải danh sách sản phẩm.'))
    } finally {
      setIsLoading(false)
    }
  }, [page, nameFilter, selectedCategories, selectedBrands, minPriceParam, maxPriceParam, sortByParam, orderByParam])

  useEffect(() => {
    void fetchProducts()
  }, [fetchProducts, lang])

  const updateParams = (mutator: (next: URLSearchParams) => void, resetPage = true) => {
    const next = new URLSearchParams(searchParams)
    mutator(next)
    if (resetPage) next.delete('page')
    setSearchParams(next)
  }

  const toggleCategory = (id: number) => {
    updateParams((next) => {
      const current = parseNumberList(next.getAll('categories'))
      next.delete('categories')
      if (current.includes(id)) {
        for (const c of current) if (c !== id) next.append('categories', String(c))
      } else {
        // Single active pill feels crisp when clicking category strip; append preserves multi if needed
        next.append('categories', String(id))
      }
    })
  }

  const clearCategories = () => {
    updateParams((next) => next.delete('categories'))
  }

  const toggleBrand = (id: number) => {
    updateParams((next) => {
      const current = parseNumberList(next.getAll('brandIds'))
      next.delete('brandIds')
      if (current.includes(id)) {
        for (const b of current) if (b !== id) next.append('brandIds', String(b))
      } else {
        for (const b of [...current, id]) next.append('brandIds', String(b))
      }
    })
  }

  const handleApplyPrice = (e: FormEvent) => {
    e.preventDefault()
    updateParams((next) => {
      const min = Number(minPriceInput)
      const max = Number(maxPriceInput)
      if (minPriceInput.trim() && Number.isFinite(min) && min > 0) {
        next.set('minPrice', String(Math.floor(min)))
      } else {
        next.delete('minPrice')
      }
      if (maxPriceInput.trim() && Number.isFinite(max) && max > 0) {
        next.set('maxPrice', String(Math.floor(max)))
      } else {
        next.delete('maxPrice')
      }
    })
    setMobileFilterOpen(false)
  }

  const handleSortChange = (option: (typeof SORT_OPTIONS)[number]) => {
    updateParams((next) => {
      next.set('sortBy', option.sortBy)
      next.set('orderBy', option.orderBy)
    })
  }

  const clearAllFilters = () => {
    setMinPriceInput('')
    setMaxPriceInput('')
    setSearchParams(new URLSearchParams())
  }

  const hasActiveFilters = Boolean(
    nameFilter || selectedCategories.length > 0 || selectedBrands.length > 0 || minPriceParam || maxPriceParam
  )

  const filterSidebarContent = (
    <div className="space-y-6">
      {/* Brands */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-stone-500">
            <Tag className="h-3.5 w-3.5 text-orange-600" />
            Thương hiệu
          </h3>
          {selectedBrands.length > 0 && (
            <button
              type="button"
              onClick={() => updateParams((next) => next.delete('brandIds'))}
              className="text-xs font-medium text-orange-600 hover:underline"
            >
              Xóa
            </button>
          )}
        </div>
        {brands.length === 0 ? (
          <p className="text-xs text-stone-400">Chưa có thương hiệu</p>
        ) : (
          <div className="space-y-1.5">
            {brands.map((brand) => {
              const checked = selectedBrands.includes(brand.id)
              const hasDup = (duplicateBrandNames.get(brand.name.toLowerCase()) ?? 0) > 1
              return (
                <label
                  key={brand.id}
                  className={`flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm transition ${
                    checked
                      ? 'bg-orange-50 font-semibold text-orange-700 ring-1 ring-orange-200'
                      : 'text-stone-700 hover:bg-stone-50'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleBrand(brand.id)}
                    className="h-4 w-4 rounded border-stone-300 accent-orange-600"
                  />
                  <span className="flex-1 truncate">
                    {brand.name}
                    {hasDup && (
                      <span className="ml-1 text-xs font-normal text-stone-400">#{brand.id}</span>
                    )}
                  </span>
                </label>
              )
            })}
          </div>
        )}
      </div>

      {/* Price range */}
      <div className="border-t border-stone-100 pt-5">
        <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-stone-500">
          Khoảng giá (₫)
        </h3>
        <form onSubmit={handleApplyPrice} className="space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min={1}
              step={1000}
              value={minPriceInput}
              onChange={(e) => setMinPriceInput(e.target.value)}
              placeholder="Từ"
              className="h-9 w-full rounded-lg border border-stone-200 bg-stone-50 px-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-orange-500 focus:bg-white focus:outline-none"
            />
            <input
              type="number"
              min={1}
              step={1000}
              value={maxPriceInput}
              onChange={(e) => setMaxPriceInput(e.target.value)}
              placeholder="Đến"
              className="h-9 w-full rounded-lg border border-stone-200 bg-stone-50 px-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-orange-500 focus:bg-white focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="w-full rounded-xl bg-stone-900 py-2 text-xs font-semibold text-white transition hover:bg-orange-600"
          >
            Áp dụng mức giá
          </button>
        </form>
      </div>

      {/* Clear all */}
      {hasActiveFilters && (
        <button
          type="button"
          onClick={clearAllFilters}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-white py-2 text-xs font-semibold text-stone-600 transition hover:border-orange-300 hover:text-orange-600"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Đặt lại tất cả bộ lọc
        </button>
      )}
    </div>
  )

  return (
    <div className="space-y-6">
      {/* Compact Editorial Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#EA580C] via-[#DC4A0A] to-[#9A3412] px-6 py-7 text-white shadow-lg shadow-orange-900/10 sm:px-9 sm:py-9">
        <div className="pointer-events-none absolute -right-14 -top-16 h-64 w-64 rounded-full bg-amber-300/20 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-20 right-24 h-56 w-56 rounded-full bg-white/10 blur-2xl" />

        <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold tracking-wide text-orange-50 backdrop-blur-xs">
              <Sparkles className="h-3.5 w-3.5 text-amber-200" />
              Kết nối trực tiếp NestJS · Prisma · PostgreSQL · Redis
            </span>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl lg:text-4xl">
              Mua sắm nhanh gọn, chọn biến thể &amp; đặt hàng trực tuyến
            </h1>
            <p className="text-sm leading-relaxed text-orange-100 sm:text-base">
              Khám phá danh mục sản phẩm có nhiều biến thể SKU, giỏ hàng theo shop, theo dõi đơn hàng,
              đánh giá sau khi nhận và bảo mật 2FA.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 lg:shrink-0">
            <a
              href="#catalog"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-orange-700 shadow-sm transition hover:bg-orange-50"
            >
              Khám phá ngay
              <ArrowRight className="h-4 w-4" />
            </a>
            <a
              href={`${API_BASE_URL}/api`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-4 py-2.5 text-sm font-semibold text-white ring-1 ring-white/25 backdrop-blur-xs transition hover:bg-white/25"
            >
              Swagger API
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        <div className="relative mt-6 flex flex-wrap gap-x-6 gap-y-2 border-t border-white/15 pt-4 text-xs font-medium text-orange-100">
          <span className="inline-flex items-center gap-1.5">
            <Truck className="h-3.5 w-3.5 text-amber-200" />
            Đặt hàng đa shop theo SKU
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-amber-200" />
            JWT Refresh Token &amp; 2FA TOTP
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Layers className="h-3.5 w-3.5 text-amber-200" />
            {totalItems > 0 ? `${totalItems} sản phẩm đang mở bán` : 'Kho sản phẩm thời gian thực'}
          </span>
        </div>
      </section>

      {/* Categories Strip */}
      {categories.length > 0 && (
        <section aria-label="Danh mục sản phẩm" className="rounded-2xl border border-stone-200/80 bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-stone-900">Danh mục nổi bật</h2>
            {selectedCategories.length > 0 && (
              <button
                type="button"
                onClick={clearCategories}
                className="text-xs font-semibold text-orange-600 hover:underline"
              >
                Xem tất cả
              </button>
            )}
          </div>
          <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={clearCategories}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-semibold transition ${
                selectedCategories.length === 0
                  ? 'border-orange-500 bg-orange-50 text-orange-700'
                  : 'border-stone-200 bg-stone-50/70 text-stone-700 hover:border-stone-300 hover:bg-white'
              }`}
            >
              <span>Tất cả</span>
            </button>
            {categories.map((cat) => {
              const active = selectedCategories.includes(cat.id)
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => toggleCategory(cat.id)}
                  className={`inline-flex shrink-0 items-center gap-2.5 rounded-xl border px-3 py-1.5 text-sm font-medium transition ${
                    active
                      ? 'border-orange-500 bg-orange-50 font-semibold text-orange-700 shadow-xs'
                      : 'border-stone-200 bg-white text-stone-700 hover:border-orange-300 hover:bg-orange-50/30'
                  }`}
                >
                  <ProductImage
                    src={cat.logo}
                    alt={cat.name}
                    seed={cat.id + 10}
                    compact
                    className="h-7 w-7 shrink-0"
                    roundedClass="rounded-lg"
                  />
                  <span className="whitespace-nowrap">{cat.name}</span>
                </button>
              )
            })}
          </div>
        </section>
      )}

      {/* Main Catalog Grid + Sidebar */}
      <section id="catalog" className="flex flex-col gap-6 lg:flex-row lg:items-start">
        {/* Desktop Sidebar */}
        <aside className="hidden w-64 shrink-0 rounded-2xl border border-stone-200/80 bg-white p-5 lg:sticky lg:top-22 lg:block">
          <div className="mb-4 flex items-center gap-2 border-b border-stone-100 pb-3">
            <SlidersHorizontal className="h-4 w-4 text-orange-600" />
            <h2 className="text-sm font-bold text-stone-900">Bộ lọc tìm kiếm</h2>
          </div>
          {filterSidebarContent}
        </aside>

        {/* Product Listing Column */}
        <div className="min-w-0 flex-1 space-y-4">
          {/* Toolbar: results count, mobile filter btn, sort pills */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200/80 bg-white px-4 py-3">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileFilterOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-semibold text-stone-700 lg:hidden"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-orange-600" />
                Bộ lọc
              </button>
              <p className="text-sm text-stone-600">
                {isLoading ? (
                  'Đang tải sản phẩm…'
                ) : (
                  <>
                    Tìm thấy <span className="font-bold text-stone-900">{totalItems}</span> sản phẩm
                  </>
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 hidden text-xs font-medium text-stone-400 sm:inline">
                Sắp xếp:
              </span>
              {SORT_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => handleSortChange(opt)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    activeSortKey === opt.key
                      ? 'bg-orange-600 text-white shadow-xs'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200/70 hover:text-stone-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Mobile collapsible filter drawer */}
          {mobileFilterOpen && (
            <div className="rounded-2xl border border-stone-200 bg-white p-4 lg:hidden">
              <div className="mb-3 flex items-center justify-between border-b border-stone-100 pb-2.5">
                <h2 className="text-sm font-bold text-stone-900">Bộ lọc</h2>
                <button
                  type="button"
                  onClick={() => setMobileFilterOpen(false)}
                  className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {filterSidebarContent}
            </div>
          )}

          {/* Active filter chips */}
          {hasActiveFilters && (
            <div className="flex flex-wrap items-center gap-2">
              {nameFilter && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-medium text-stone-700 ring-1 ring-stone-200">
                  Từ khóa: <strong className="text-stone-900">&ldquo;{nameFilter}&rdquo;</strong>
                  <button
                    type="button"
                    onClick={() => updateParams((n) => n.delete('name'))}
                    className="text-stone-400 hover:text-red-600"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              )}
              {selectedCategories.map((id) => {
                const cat = categories.find((c) => c.id === id)
                return (
                  <span
                    key={`cat-${id}`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-orange-50 px-3 py-1 text-xs font-medium text-orange-700 ring-1 ring-orange-200"
                  >
                    Danh mục: {cat?.name ?? `#${id}`}
                    <button
                      type="button"
                      onClick={() => toggleCategory(id)}
                      className="text-orange-400 hover:text-orange-800"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )
              })}
              {selectedBrands.map((id) => {
                const brand = brands.find((b) => b.id === id)
                return (
                  <span
                    key={`br-${id}`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-medium text-stone-700 ring-1 ring-stone-200"
                  >
                    Thương hiệu: {brand ? `${brand.name} #${brand.id}` : `#${id}`}
                    <button
                      type="button"
                      onClick={() => toggleBrand(id)}
                      className="text-stone-400 hover:text-red-600"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )
              })}
              {(minPriceParam || maxPriceParam) && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-medium text-stone-700 ring-1 ring-stone-200">
                  Giá: {minPriceParam ? formatCurrency(Number(minPriceParam)) : '0 ₫'} –{' '}
                  {maxPriceParam ? formatCurrency(Number(maxPriceParam)) : '∞'}
                  <button
                    type="button"
                    onClick={() =>
                      updateParams((n) => {
                        n.delete('minPrice')
                        n.delete('maxPrice')
                      })
                    }
                    className="text-stone-400 hover:text-red-600"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              )}
              <button
                type="button"
                onClick={clearAllFilters}
                className="text-xs font-semibold text-orange-600 hover:underline"
              >
                Xóa tất cả
              </button>
            </div>
          )}

          {/* Error state */}
          {error && (
            <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-red-200 bg-white px-6 py-12 text-center">
              <p className="text-sm font-medium text-red-700">{error}</p>
              <button
                type="button"
                onClick={() => void fetchProducts()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-orange-700"
              >
                <RefreshCw className="h-4 w-4" />
                Thử lại
              </button>
            </div>
          )}

          {/* Loading skeletons */}
          {isLoading && !error && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div
                  key={i}
                  className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white p-3"
                >
                  <div className="aspect-square animate-pulse rounded-xl bg-stone-100" />
                  <div className="mt-3 h-4 w-4/5 animate-pulse rounded bg-stone-100" />
                  <div className="mt-2 h-4 w-2/5 animate-pulse rounded bg-stone-100" />
                  <div className="mt-3 h-5 w-1/2 animate-pulse rounded bg-orange-50" />
                </div>
              ))}
            </div>
          )}

          {/* Empty state */}
          {!isLoading && !error && products.length === 0 && (
            <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-stone-200/80 bg-white px-6 py-16 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-stone-100 text-stone-400">
                <Layers className="h-7 w-7" />
              </div>
              <h3 className="text-base font-bold text-stone-900">Không tìm thấy sản phẩm phù hợp</h3>
              <p className="max-w-sm text-sm text-stone-500">
                Thử thay đổi từ khóa tìm kiếm, danh mục hoặc khoảng giá để xem thêm sản phẩm.
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="mt-1 inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-orange-700"
                >
                  <RotateCcw className="h-4 w-4" />
                  Xóa bộ lọc
                </button>
              )}
            </div>
          )}

          {/* Product Grid */}
          {!isLoading && !error && products.length > 0 && (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {products.map((product) => {
                  const displayName = getLocalizedProductName(
                    product.name,
                    product.productTranslations,
                    lang
                  )
                  const discount = getDiscountPercent(product.basePrice, product.virtualPrice)
                  const optionCount = product.variants.reduce((sum, v) => sum + v.options.length, 0)

                  return (
                    <Link
                      key={product.id}
                      to={`/products/${product.id}`}
                      className="group flex flex-col overflow-hidden rounded-2xl border border-stone-200/80 bg-white transition duration-200 hover:-translate-y-0.5 hover:border-orange-300/80 hover:shadow-lg hover:shadow-stone-900/6"
                    >
                      <div className="relative aspect-square overflow-hidden bg-stone-50">
                        <ProductImage
                          src={product.images?.[0]}
                          alt={displayName}
                          seed={product.id}
                          className="h-full w-full transition duration-300 group-hover:scale-105"
                        />
                        {discount !== null && (
                          <span className="absolute left-2.5 top-2.5 rounded-lg bg-orange-600 px-2 py-0.5 text-[11px] font-bold text-white shadow-xs">
                            -{discount}%
                          </span>
                        )}
                        {product.variants.length > 0 && (
                          <span className="absolute bottom-2.5 right-2.5 rounded-lg bg-white/90 px-2 py-0.5 text-[10px] font-semibold text-stone-600 ring-1 ring-black/5 backdrop-blur-xs">
                            {product.variants.length} phân loại
                          </span>
                        )}
                      </div>

                      <div className="flex flex-1 flex-col p-3.5">
                        <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-stone-900 transition group-hover:text-orange-600">
                          {displayName}
                        </h3>

                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {product.variants.slice(0, 2).map((v) => (
                            <span
                              key={v.value}
                              className="rounded-md bg-stone-100 px-1.5 py-0.5 text-[10px] font-medium text-stone-500"
                            >
                              {v.value}: {v.options.length}
                            </span>
                          ))}
                        </div>

                        <div className="mt-auto pt-3">
                          <div className="flex items-baseline gap-2">
                            <span className="text-base font-extrabold text-orange-600">
                              {formatCurrency(product.basePrice)}
                            </span>
                            {discount !== null && (
                              <span className="text-xs text-stone-400 line-through">
                                {formatCurrency(product.virtualPrice)}
                              </span>
                            )}
                          </div>
                          <div className="mt-1.5 flex items-center justify-between text-[11px] text-stone-400">
                            <span>Mã #{product.id}</span>
                            {optionCount > 0 && <span>{optionCount} tùy chọn</span>}
                          </div>
                        </div>
                      </div>
                    </Link>
                  )
                })}
              </div>

              <Pagination
                page={page}
                totalPages={totalPages}
                onPageChange={(nextPage) => {
                  updateParams((next) => next.set('page', String(nextPage)), false)
                  window.scrollTo({ top: 0, behavior: 'smooth' })
                }}
              />
            </>
          )}
        </div>
      </section>
    </div>
  )
}
