import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import {
  ArrowRight,
  Layers,
  PackageCheck,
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
import { useToast } from '../contexts/ToastContext'
import {
  formatCurrency,
  getApiErrorMessage,
  getDiscountPercent,
  getLocalizedName,
  getLocalizedProductName,
  getValidImageUrl
} from '../lib/format'
import { translateVariantAxis, useI18n } from '../lib/i18n'
import http from '../lib/http'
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

function parseNumberList(values: string[]): number[] {
  return values
    .map((v) => Number(v))
    .filter((n) => Number.isInteger(n) && n > 0)
}

export default function HomePage() {
  const { lang, t } = useI18n()
  const toast = useToast()
  const [searchParams, setSearchParams] = useSearchParams()

  const sortOptions = useMemo<
    Array<{ key: SortOptionKey; label: string; sortBy: SortBy; orderBy: OrderBy }>
  >(
    () => [
      { key: 'newest', label: t('home.sortNewest'), sortBy: 'createdAt', orderBy: 'desc' },
      { key: 'sale', label: t('home.sortSale'), sortBy: 'sale', orderBy: 'desc' },
      { key: 'price_asc', label: t('home.sortPriceAsc'), sortBy: 'price', orderBy: 'asc' },
      { key: 'price_desc', label: t('home.sortPriceDesc'), sortBy: 'price', orderBy: 'desc' }
    ],
    [t]
  )

  const [categories, setCategories] = useState<Category[]>([])
  const [brands, setBrands] = useState<Brand[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [totalItems, setTotalItems] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false)
  const productsRequestIdRef = useRef(0)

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
    const match = sortOptions.find((s) => s.sortBy === sortByParam && s.orderBy === orderByParam)
    return match?.key ?? 'newest'
  }, [sortOptions, sortByParam, orderByParam])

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

  const brandGroups = useMemo(() => {
    const map = new Map<string, { key: string; name: string; logo: string; ids: number[] }>()
    for (const b of brands) {
      const trimmed = getLocalizedName(b.name, b.brandTranslations, lang).trim()
      const key = trimmed.toLowerCase()
      const existing = map.get(key)
      if (existing) {
        existing.ids.push(b.id)
        if (!existing.logo && b.logo) existing.logo = b.logo
      } else {
        map.set(key, { key, name: trimmed, logo: b.logo, ids: [b.id] })
      }
    }
    return Array.from(map.values())
  }, [brands, lang])

  const brandNameById = useMemo(() => {
    const map = new Map<number, string>()
    for (const b of brands) {
      map.set(b.id, getLocalizedName(b.name, b.brandTranslations, lang).trim())
    }
    return map
  }, [brands, lang])

  const fetchProducts = useCallback(async () => {
    const reqId = ++productsRequestIdRef.current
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
      if (productsRequestIdRef.current !== reqId) return
      setProducts(res.data.data)
      setTotalItems(res.data.totalItems)
      setTotalPages(Math.max(1, res.data.totalPages))
    } catch (err) {
      if (productsRequestIdRef.current !== reqId) return
      setError(getApiErrorMessage(err, t('home.loadError'), lang))
    } finally {
      if (productsRequestIdRef.current === reqId) {
        setIsLoading(false)
      }
    }
  }, [
    page,
    nameFilter,
    selectedCategories,
    selectedBrands,
    minPriceParam,
    maxPriceParam,
    sortByParam,
    orderByParam,
    lang,
    t
  ])

  useEffect(() => {
    void fetchProducts()
  }, [fetchProducts])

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
        next.append('categories', String(id))
      }
    })
  }

  const clearCategories = () => {
    updateParams((next) => next.delete('categories'))
  }

  const toggleBrandGroup = (ids: number[]) => {
    updateParams((next) => {
      const current = parseNumberList(next.getAll('brandIds'))
      const idSet = new Set(ids)
      const isAnySelected = ids.some((id) => current.includes(id))
      next.delete('brandIds')
      if (isAnySelected) {
        for (const b of current) if (!idSet.has(b)) next.append('brandIds', String(b))
      } else {
        const merged = Array.from(new Set([...current, ...ids]))
        for (const b of merged) next.append('brandIds', String(b))
      }
    })
  }

  const handleApplyPrice = (e: FormEvent) => {
    e.preventDefault()
    const min = Number(minPriceInput)
    const max = Number(maxPriceInput)
    const hasMin = Boolean(minPriceInput.trim()) && Number.isFinite(min) && min > 0
    const hasMax = Boolean(maxPriceInput.trim()) && Number.isFinite(max) && max > 0
    if (hasMin && hasMax && Math.floor(min) > Math.floor(max)) {
      toast.warning(t('home.priceInvalid'))
      return
    }
    updateParams((next) => {
      if (hasMin) {
        next.set('minPrice', String(Math.floor(min)))
      } else {
        next.delete('minPrice')
      }
      if (hasMax) {
        next.set('maxPrice', String(Math.floor(max)))
      } else {
        next.delete('maxPrice')
      }
    })
    setMobileFilterOpen(false)
  }

  const handleSortChange = (option: (typeof sortOptions)[number]) => {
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
            {t('home.brandsTitle')}
          </h3>
          {selectedBrands.length > 0 && (
            <button
              type="button"
              onClick={() => updateParams((next) => next.delete('brandIds'))}
              className="text-xs font-medium text-orange-600 hover:underline"
            >
              {t('common.clear')}
            </button>
          )}
        </div>
        {brandGroups.length === 0 ? (
          <p className="text-xs text-stone-400">{t('home.brandsEmpty')}</p>
        ) : (
          <div className="space-y-1.5">
            {brandGroups.map((group) => {
              const checked = group.ids.some((id) => selectedBrands.includes(id))
              const logoUrl = getValidImageUrl(group.logo)
              return (
                <label
                  key={group.key}
                  className={`flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm transition ${
                    checked
                      ? 'bg-orange-50 font-semibold text-orange-700 ring-1 ring-orange-200'
                      : 'text-stone-700 hover:bg-stone-50'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleBrandGroup(group.ids)}
                    className="h-4 w-4 rounded border-stone-300 accent-orange-600"
                  />
                  {logoUrl && (
                    <img
                      src={logoUrl}
                      alt=""
                      className="h-5 w-5 shrink-0 rounded bg-white object-contain p-0.5 ring-1 ring-stone-200/70"
                    />
                  )}
                  <span className="flex-1 truncate">{group.name}</span>
                </label>
              )
            })}
          </div>
        )}
      </div>

      {/* Price range */}
      <div className="border-t border-stone-100 pt-5">
        <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-stone-500">
          {t('home.priceRangeTitle')}
        </h3>
        <form onSubmit={handleApplyPrice} className="space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min={1}
              step={1000}
              value={minPriceInput}
              onChange={(e) => setMinPriceInput(e.target.value)}
              placeholder={t('home.priceFrom')}
              className="h-9 w-full rounded-lg border border-stone-200 bg-stone-50 px-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-orange-500 focus:bg-white focus:outline-none"
            />
            <input
              type="number"
              min={1}
              step={1000}
              value={maxPriceInput}
              onChange={(e) => setMaxPriceInput(e.target.value)}
              placeholder={t('home.priceTo')}
              className="h-9 w-full rounded-lg border border-stone-200 bg-stone-50 px-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-orange-500 focus:bg-white focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="w-full rounded-xl bg-stone-900 py-2 text-xs font-semibold text-white transition hover:bg-orange-600"
          >
            {t('home.priceApply')}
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
          {t('home.resetFilters')}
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
              {t('home.heroBadge')}
            </span>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl lg:text-4xl">
              {t('home.heroTitle')}
            </h1>
            <p className="text-sm leading-relaxed text-orange-100 sm:text-base">
              {t('home.heroDesc')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 lg:shrink-0">
            <a
              href="#catalog"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-orange-700 shadow-sm transition hover:bg-orange-50"
            >
              {t('home.heroShopNow')}
              <ArrowRight className="h-4 w-4" />
            </a>
            <Link
              to="/orders"
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-4 py-2.5 text-sm font-semibold text-white ring-1 ring-white/25 backdrop-blur-xs transition hover:bg-white/25"
            >
              <PackageCheck className="h-4 w-4" />
              {t('home.heroTrackOrders')}
            </Link>
          </div>
        </div>

        <div className="relative mt-6 flex flex-wrap gap-x-6 gap-y-2 border-t border-white/15 pt-4 text-xs font-medium text-orange-100">
          <span className="inline-flex items-center gap-1.5">
            <Truck className="h-3.5 w-3.5 text-amber-200" />
            {t('home.heroFastShip')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-amber-200" />
            {t('home.heroSecurePay')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Layers className="h-3.5 w-3.5 text-amber-200" />
            {totalItems > 0
              ? t('home.heroCount', { count: totalItems })
              : t('home.heroFallbackCount')}
          </span>
        </div>
      </section>

      {/* Categories Strip */}
      {categories.length > 0 && (
        <section
          aria-label={t('home.categoriesAria')}
          className="rounded-2xl border border-stone-200/80 bg-white p-4"
        >
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-stone-900">{t('home.categoriesTitle')}</h2>
            {selectedCategories.length > 0 && (
              <button
                type="button"
                onClick={clearCategories}
                className="text-xs font-semibold text-orange-600 hover:underline"
              >
                {t('home.viewAll')}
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
              <span>{t('common.all')}</span>
            </button>
            {categories.map((cat) => {
              const active = selectedCategories.includes(cat.id)
              const catName = getLocalizedName(cat.name, cat.categoryTranslations, lang)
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
                    alt={catName}
                    seed={cat.id + 10}
                    compact
                    className="h-7 w-7 shrink-0"
                    roundedClass="rounded-lg"
                  />
                  <span className="whitespace-nowrap">{catName}</span>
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
            <h2 className="text-sm font-bold text-stone-900">{t('home.filtersTitle')}</h2>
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
                {t('home.filtersShort')}
              </button>
              <p className="text-sm text-stone-600">
                {isLoading ? (
                  t('home.loadingProducts')
                ) : (
                  <>
                    {t('home.foundPrefix')}{' '}
                    <span className="font-bold text-stone-900">{totalItems}</span>{' '}
                    {t('home.foundSuffix')}
                  </>
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 hidden text-xs font-medium text-stone-400 sm:inline">
                {t('home.sortLabel')}
              </span>
              {sortOptions.map((opt) => (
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
                <h2 className="text-sm font-bold text-stone-900">{t('home.filtersShort')}</h2>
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
                  {t('home.chipKeyword')}{' '}
                  <strong className="text-stone-900">&ldquo;{nameFilter}&rdquo;</strong>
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
                const catName = cat ? getLocalizedName(cat.name, cat.categoryTranslations, lang) : `#${id}`
                return (
                  <span
                    key={`cat-${id}`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-orange-50 px-3 py-1 text-xs font-medium text-orange-700 ring-1 ring-orange-200"
                  >
                    {t('home.chipCategory')} {catName}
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
              {brandGroups
                .filter((g) => g.ids.some((id) => selectedBrands.includes(id)))
                .map((group) => (
                  <span
                    key={`br-grp-${group.key}`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-medium text-stone-700 ring-1 ring-stone-200"
                  >
                    {t('home.chipBrand')} {group.name}
                    <button
                      type="button"
                      onClick={() => toggleBrandGroup(group.ids)}
                      className="text-stone-400 hover:text-red-600"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              {selectedBrands
                .filter((id) => !brandNameById.has(id))
                .map((id) => (
                  <span
                    key={`br-${id}`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-medium text-stone-700 ring-1 ring-stone-200"
                  >
                    {t('home.chipBrandId', { id })}
                    <button
                      type="button"
                      onClick={() => toggleBrandGroup([id])}
                      className="text-stone-400 hover:text-red-600"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              {(minPriceParam || maxPriceParam) && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-medium text-stone-700 ring-1 ring-stone-200">
                  {t('home.chipPrice')}{' '}
                  {minPriceParam ? formatCurrency(Number(minPriceParam), lang) : '0 ₫'} –{' '}
                  {maxPriceParam ? formatCurrency(Number(maxPriceParam), lang) : '∞'}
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
                {t('common.clearAll')}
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
                {t('common.retry')}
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
              <h3 className="text-base font-bold text-stone-900">{t('home.emptyTitle')}</h3>
              <p className="max-w-sm text-sm text-stone-500">{t('home.emptyDesc')}</p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="mt-1 inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-orange-700"
                >
                  <RotateCcw className="h-4 w-4" />
                  {t('home.clearFiltersBtn')}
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
                            {t('home.variantsBadge', { count: product.variants.length })}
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
                              {translateVariantAxis(v.value, lang)}: {v.options.length}
                            </span>
                          ))}
                        </div>

                        <div className="mt-auto pt-3">
                          <div className="flex items-baseline gap-2">
                            <span className="text-base font-extrabold text-orange-600">
                              {formatCurrency(product.basePrice, lang)}
                            </span>
                            {discount !== null && (
                              <span className="text-xs text-stone-400 line-through">
                                {formatCurrency(product.virtualPrice, lang)}
                              </span>
                            )}
                          </div>
                          <div className="mt-1.5 flex items-center justify-between text-[11px] text-stone-400">
                            <span>{brandNameById.get(product.brandId) ?? t('common.official')}</span>
                            {optionCount > 0 && (
                              <span>{t('home.optionsBadge', { count: optionCount })}</span>
                            )}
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
