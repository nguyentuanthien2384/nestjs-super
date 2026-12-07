import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode
} from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router'
import axios from 'axios'
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Clock,
  CornerDownLeft,
  Footprints,
  Headphones,
  Laptop,
  Layers,
  Loader2,
  Search,
  Smartphone,
  Tablet,
  Tag,
  Watch,
  X
} from 'lucide-react'
import ProductImage from './ProductImage'
import {
  formatCurrency,
  getApiErrorMessage,
  getDiscountPercent,
  getLocalizedName,
  getLocalizedProductName,
  getValidImageUrl
} from '../lib/format'
import { fetchCatalogMeta, getCachedCatalogMeta } from '../lib/catalogCache'
import { useI18n } from '../lib/i18n'
import http from '../lib/http'
import type { Brand, Category, PaginatedRes, Product } from '../types/api'

interface SearchModalProps {
  isOpen: boolean
  initialQuery: string
  onClose: () => void
}

interface SearchModalContentProps {
  initialQuery: string
  onClose: () => void
}

interface SuggestedKeyword {
  id: string
  label: string
  icon: ReactNode
}

interface BrandGroup {
  key: string
  name: string
  logo: string
  ids: number[]
}

interface NavigableAction {
  id: string
  onSelect: () => void
}

const RECENT_STORAGE_KEY = 'nopiko_recent_searches'
const MAX_RECENT_SEARCHES = 5
const PRODUCT_PREVIEW_LIMIT = 6

function normalizeVi(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim()
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function highlightMatch(text: string, query: string): ReactNode {
  const trimmed = query.trim()
  if (!trimmed) return text
  const regex = new RegExp(`(${escapeRegExp(trimmed)})`, 'gi')
  const parts = text.split(regex)
  if (parts.length <= 1) return text
  const lowerQuery = trimmed.toLowerCase()
  return parts.map((part, idx) =>
    part.toLowerCase() === lowerQuery ? (
      <mark key={idx} className="rounded bg-orange-100 px-0.5 text-orange-800">
        {part}
      </mark>
    ) : (
      <span key={idx}>{part}</span>
    )
  )
}

function readRecentSearches(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((item): item is string => typeof item === 'string' && Boolean(item.trim()))
      .slice(0, MAX_RECENT_SEARCHES)
  } catch {
    return []
  }
}

function writeRecentSearches(items: string[]) {
  try {
    if (items.length === 0) {
      localStorage.removeItem(RECENT_STORAGE_KEY)
    } else {
      localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(items.slice(0, MAX_RECENT_SEARCHES)))
    }
  } catch {
    // Ignore storage quota or private-browsing errors
  }
}

export default function SearchModal({ isOpen, initialQuery, onClose }: SearchModalProps) {
  if (!isOpen) return null

  return <SearchModalContent initialQuery={initialQuery} onClose={onClose} />
}

function SearchModalContent({ initialQuery, onClose }: SearchModalContentProps) {
  const { lang, t } = useI18n()
  const navigate = useNavigate()

  const [inputValue, setInputValue] = useState(initialQuery)
  const [products, setProducts] = useState<Product[]>([])
  const [totalItems, setTotalItems] = useState(0)
  const [isSearching, setIsSearching] = useState(() => Boolean(initialQuery.trim()))
  const [settledQuery, setSettledQuery] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [activeIndex, setActiveIndex] = useState(-1)
  const [recentSearches, setRecentSearches] = useState<string[]>(readRecentSearches)
  const [retryToken, setRetryToken] = useState(0)

  const [categories, setCategories] = useState<Category[]>(
    () => getCachedCatalogMeta(lang)?.categories ?? []
  )
  const [brands, setBrands] = useState<Brand[]>(
    () => getCachedCatalogMeta(lang)?.brands ?? []
  )

  const inputRef = useRef<HTMLInputElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)
  const skipDebounceRef = useRef(Boolean(initialQuery.trim()))
  const requestIdRef = useRef(0)
  const abortControllerRef = useRef<AbortController | null>(null)
  const itemRefs = useRef<Map<number, HTMLElement>>(new Map())

  const trimmed = inputValue.trim()

  const suggestedKeywords = useMemo<SuggestedKeyword[]>(
    () => [
      {
        id: 'iphone',
        label: 'iPhone',
        icon: <Smartphone className="h-4 w-4 shrink-0 text-rose-500" />
      },
      {
        id: 'macbook',
        label: 'MacBook',
        icon: <Laptop className="h-4 w-4 shrink-0 text-slate-700" />
      },
      {
        id: 'airpods',
        label: 'AirPods',
        icon: <Headphones className="h-4 w-4 shrink-0 text-cyan-600" />
      },
      {
        id: 'samsung',
        label: 'Samsung',
        icon: <Tablet className="h-4 w-4 shrink-0 text-blue-600" />
      },
      {
        id: 'nike',
        label: 'Nike',
        icon: <Footprints className="h-4 w-4 shrink-0 text-amber-500" />
      },
      {
        id: 'watch',
        label: t('search.keywordWatch'),
        icon: <Watch className="h-4 w-4 shrink-0 text-emerald-600" />
      }
    ],
    [t]
  )

  const brandGroups = useMemo<BrandGroup[]>(() => {
    const map = new Map<string, BrandGroup>()
    for (const b of brands) {
      const name = getLocalizedName(b.name, b.brandTranslations, lang).trim()
      const key = name.toLowerCase()
      const existing = map.get(key)
      if (existing) {
        existing.ids.push(b.id)
        if (!existing.logo && b.logo) existing.logo = b.logo
      } else {
        map.set(key, { key, name, logo: b.logo, ids: [b.id] })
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

  const quickFilters = useMemo(() => {
    if (!trimmed) return { categories: [] as Array<{ cat: Category; name: string }>, brands: [] as BrandGroup[] }
    const normQuery = normalizeVi(trimmed)
    if (!normQuery) return { categories: [], brands: [] }

    const matchedCategories = categories
      .map((cat) => ({
        cat,
        name: getLocalizedName(cat.name, cat.categoryTranslations, lang).trim()
      }))
      .filter(({ name }) => normalizeVi(name).includes(normQuery))

    const matchedBrands = brandGroups.filter((group) => normalizeVi(group.name).includes(normQuery))

    const catLimit = Math.min(matchedCategories.length, Math.max(2, 4 - Math.min(2, matchedBrands.length)))
    const brandLimit = Math.min(matchedBrands.length, 4 - catLimit)

    return {
      categories: matchedCategories.slice(0, catLimit),
      brands: matchedBrands.slice(0, brandLimit)
    }
  }, [trimmed, categories, brandGroups, lang])

  const saveRecentSearch = useCallback((keyword: string) => {
    const clean = keyword.trim()
    if (!clean) return
    setRecentSearches((prev) => {
      const next = [clean, ...prev.filter((item) => item.toLowerCase() !== clean.toLowerCase())].slice(
        0,
        MAX_RECENT_SEARCHES
      )
      writeRecentSearches(next)
      return next
    })
  }, [])

  const removeRecentSearch = useCallback((keyword: string) => {
    setRecentSearches((prev) => {
      const next = prev.filter((item) => item !== keyword)
      writeRecentSearches(next)
      return next
    })
  }, [])

  const clearRecentSearches = useCallback(() => {
    setRecentSearches([])
    writeRecentSearches([])
  }, [])

  const closeWithoutNavigation = useCallback(() => {
    onClose()
    const target = previousFocusRef.current
    if (target && typeof target.focus === 'function') {
      requestAnimationFrame(() => target.focus({ preventScroll: true }))
    }
  }, [onClose])

  const navigateAndClose = useCallback(
    (path: string, keywordToSave?: string) => {
      if (keywordToSave) {
        saveRecentSearch(keywordToSave)
      }
      onClose()
      navigate(path)
    },
    [navigate, onClose, saveRecentSearch]
  )

  const submitFullSearch = useCallback(
    (keyword: string) => {
      const clean = keyword.trim()
      if (!clean) {
        navigateAndClose('/')
        return
      }
      navigateAndClose(`/?name=${encodeURIComponent(clean)}`, clean)
    },
    [navigateAndClose]
  )

  const triggerImmediateSearch = useCallback((keyword: string) => {
    skipDebounceRef.current = true
    setInputValue(keyword)
    setActiveIndex(-1)
    inputRef.current?.focus({ preventScroll: true })
  }, [])

  const handleClearInput = useCallback(() => {
    skipDebounceRef.current = false
    abortControllerRef.current?.abort()
    setInputValue('')
    setProducts([])
    setTotalItems(0)
    setSettledQuery('')
    setError(null)
    setIsSearching(false)
    setActiveIndex(-1)
    inputRef.current?.focus({ preventScroll: true })
  }, [])

  // Pre-paint scroll lock with scrollbar compensation + immediate preventScroll focus
  useLayoutEffect(() => {
    previousFocusRef.current = document.activeElement as HTMLElement | null

    const rootEl = document.getElementById('root') ?? document.body
    const widthBefore = rootEl.getBoundingClientRect().width
    const prevOverflow = document.body.style.overflow
    const prevPaddingRight = document.body.style.paddingRight

    document.body.style.overflow = 'hidden'
    const widthDiff = Math.round(rootEl.getBoundingClientRect().width - widthBefore)
    if (widthDiff > 0) {
      const currentPadding = parseFloat(window.getComputedStyle(document.body).paddingRight) || 0
      document.body.style.paddingRight = `${currentPadding + widthDiff}px`
    }

    const inputEl = inputRef.current
    if (inputEl) {
      inputEl.focus({ preventScroll: true })
      if (inputEl.value) {
        inputEl.select()
      }
    }

    return () => {
      document.body.style.overflow = prevOverflow
      document.body.style.paddingRight = prevPaddingRight
      abortControllerRef.current?.abort()
    }
  }, [])

  // Lazy-load and share cached categories & brands per language
  useEffect(() => {
    const cached = getCachedCatalogMeta(lang)
    if (cached) {
      setCategories((prev) => (prev === cached.categories ? prev : cached.categories))
      setBrands((prev) => (prev === cached.brands ? prev : cached.brands))
      return
    }

    let active = true
    fetchCatalogMeta(lang)
      .then((meta) => {
        if (!active) return
        setCategories(meta.categories)
        setBrands(meta.brands)
      })
      .catch(() => {
        // Non-blocking: product search still works without metadata cache
      })

    return () => {
      active = false
    }
  }, [lang])

  // Debounced live product search (immediate when triggered via chip or initial query)
  useEffect(() => {
    if (!trimmed) {
      abortControllerRef.current?.abort()
      setProducts([])
      setTotalItems(0)
      setSettledQuery('')
      setError(null)
      setIsSearching(false)
      return
    }

    const runSearch = () => {
      abortControllerRef.current?.abort()
      const controller = new AbortController()
      abortControllerRef.current = controller
      const reqId = ++requestIdRef.current

      setIsSearching(true)
      setError(null)

      http
        .get<PaginatedRes<Product>>('/products', {
          params: {
            page: 1,
            limit: PRODUCT_PREVIEW_LIMIT,
            name: trimmed,
            sortBy: 'createdAt',
            orderBy: 'desc'
          },
          signal: controller.signal
        })
        .then((res) => {
          if (requestIdRef.current !== reqId || controller.signal.aborted) return
          setProducts(res.data.data)
          setTotalItems(res.data.totalItems)
          setSettledQuery(trimmed)
          setActiveIndex(-1)
        })
        .catch((err: unknown) => {
          if (axios.isCancel(err) || controller.signal.aborted) return
          if (requestIdRef.current !== reqId) return
          setError(getApiErrorMessage(err, t('search.loadError'), lang))
          setSettledQuery(trimmed)
        })
        .finally(() => {
          if (requestIdRef.current === reqId && !controller.signal.aborted) {
            setIsSearching(false)
          }
        })
    }

    if (skipDebounceRef.current) {
      skipDebounceRef.current = false
      runSearch()
      return
    }

    const timer = window.setTimeout(runSearch, 250)
    return () => {
      window.clearTimeout(timer)
    }
  }, [trimmed, lang, t, retryToken])

  const isPending = Boolean(trimmed) && (isSearching || settledQuery !== trimmed) && !error
  const showSkeleton = isPending && products.length === 0
  const showEmptyResults =
    Boolean(trimmed) && settledQuery === trimmed && !isSearching && !error && products.length === 0
  const showViewAll = Boolean(trimmed) && !error && (products.length > 0 || settledQuery === trimmed)
  const hasQuickFilters = quickFilters.categories.length > 0 || quickFilters.brands.length > 0

  // Flat ordered list of keyboard-navigable actions matching rendered order
  const actions = useMemo<NavigableAction[]>(() => {
    if (!trimmed) {
      const list: NavigableAction[] = suggestedKeywords.map((kw) => ({
        id: `suggest-${kw.id}`,
        onSelect: () => triggerImmediateSearch(kw.label)
      }))
      for (const recent of recentSearches) {
        list.push({
          id: `recent-${recent}`,
          onSelect: () => triggerImmediateSearch(recent)
        })
      }
      return list
    }

    const list: NavigableAction[] = []

    for (const product of products) {
      list.push({
        id: `product-${product.id}`,
        onSelect: () => navigateAndClose(`/products/${product.id}`, trimmed)
      })
    }

    for (const { cat } of quickFilters.categories) {
      list.push({
        id: `cat-${cat.id}`,
        onSelect: () => navigateAndClose(`/?categories=${cat.id}`)
      })
    }

    for (const group of quickFilters.brands) {
      const params = new URLSearchParams()
      for (const id of group.ids) {
        params.append('brandIds', String(id))
      }
      list.push({
        id: `brand-${group.key}`,
        onSelect: () => navigateAndClose(`/?${params.toString()}`)
      })
    }

    if (showEmptyResults) {
      for (const kw of suggestedKeywords) {
        list.push({
          id: `empty-suggest-${kw.id}`,
          onSelect: () => triggerImmediateSearch(kw.label)
        })
      }
    }

    if (showViewAll) {
      list.push({
        id: 'view-all',
        onSelect: () => submitFullSearch(trimmed)
      })
    }

    return list
  }, [
    trimmed,
    suggestedKeywords,
    recentSearches,
    products,
    quickFilters,
    showEmptyResults,
    showViewAll,
    triggerImmediateSearch,
    navigateAndClose,
    submitFullSearch
  ])

  const actionIndexById = useMemo(() => {
    const map = new Map<string, number>()
    actions.forEach((action, index) => {
      map.set(action.id, index)
    })
    return map
  }, [actions])

  useEffect(() => {
    setActiveIndex(-1)
  }, [trimmed])

  useEffect(() => {
    if (activeIndex < 0) return
    const el = itemRefs.current.get(activeIndex)
    el?.scrollIntoView({ block: 'nearest' })
  }, [activeIndex])

  const setItemRef = (index: number) => (el: HTMLElement | null) => {
    if (el) {
      itemRefs.current.set(index, el)
    } else {
      itemRefs.current.delete(index)
    }
  }

  const handleInputKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return

    if (e.key === 'Escape') {
      e.preventDefault()
      closeWithoutNavigation()
      return
    }

    const total = actions.length
    const isEmptyMode = !trimmed

    if (e.key === 'ArrowDown' || (isEmptyMode && e.key === 'ArrowRight')) {
      if (total === 0) return
      e.preventDefault()
      setActiveIndex((prev) => (prev + 1 >= total ? 0 : prev + 1))
      return
    }

    if (e.key === 'ArrowUp' || (isEmptyMode && e.key === 'ArrowLeft')) {
      if (total === 0) return
      e.preventDefault()
      setActiveIndex((prev) => (prev <= 0 ? total - 1 : prev - 1))
      return
    }

    if (e.key === 'Enter') {
      e.preventDefault()
      if (activeIndex >= 0 && activeIndex < total) {
        actions[activeIndex].onSelect()
      } else if (trimmed) {
        submitFullSearch(trimmed)
      }
    }
  }

  return createPortal(
    <div
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          closeWithoutNavigation()
        }
      }}
      className="animate-backdrop fixed inset-0 z-50 flex items-start justify-center bg-slate-900/50 px-4 pt-[10vh] sm:pt-[14vh]"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('search.dialogAria')}
        className="animate-search-modal w-full max-w-[680px] overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-2xl shadow-stone-900/20"
      >
        {/* Modal Search Header */}
        <div className="flex items-center gap-3 border-b border-stone-200/80 px-5 py-4">
          <Search className="h-5 w-5 shrink-0 text-stone-400" strokeWidth={2.2} />
          <input
            ref={inputRef}
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder={t('search.modalPlaceholder')}
            aria-label={t('search.dialogAria')}
            className="min-w-0 flex-1 bg-transparent text-base text-stone-900 placeholder:text-stone-400 focus:outline-none sm:text-[17px]"
          />
          {isSearching && <Loader2 className="h-4 w-4 shrink-0 animate-spin text-orange-500" />}
          {inputValue && (
            <button
              type="button"
              onClick={handleClearInput}
              aria-label={t('nav.clearSearch')}
              className="rounded-lg p-1 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={closeWithoutNavigation}
            className="shrink-0 rounded-md border border-stone-200 bg-stone-50 px-2 py-1 text-[11px] font-semibold tracking-wide text-stone-500 shadow-[0_1px_0_rgba(0,0,0,0.04)] transition hover:border-stone-300 hover:bg-stone-100 hover:text-stone-700"
          >
            ESC
          </button>
        </div>

        {/* Scrollable Modal Body */}
        <div className="max-h-[60vh] overflow-y-auto px-5 py-5">
          {/* Empty State: Suggested Keywords + Recent Searches */}
          {!trimmed && (
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
                {t('search.suggestedTitle')}
              </p>
              <div className="mt-4 flex flex-wrap gap-2.5">
                {suggestedKeywords.map((kw) => {
                  const idx = actionIndexById.get(`suggest-${kw.id}`) ?? -1
                  const isActive = idx !== -1 && idx === activeIndex
                  return (
                    <button
                      key={kw.id}
                      ref={idx !== -1 ? setItemRef(idx) : undefined}
                      type="button"
                      onMouseEnter={() => {
                        if (idx !== -1) setActiveIndex(idx)
                      }}
                      onClick={() => triggerImmediateSearch(kw.label)}
                      className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-medium transition ${
                        isActive
                          ? 'border-orange-500 bg-orange-50 text-orange-700 ring-2 ring-orange-500/15'
                          : 'border-stone-200/90 bg-stone-50/70 text-stone-800 hover:border-orange-300 hover:bg-orange-50/60 hover:text-orange-700'
                      }`}
                    >
                      {kw.icon}
                      <span>{kw.label}</span>
                    </button>
                  )
                })}
              </div>

              {recentSearches.length > 0 && (
                <div className="mt-6 border-t border-stone-100 pt-5">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
                      {t('search.recentTitle')}
                    </p>
                    <button
                      type="button"
                      onClick={clearRecentSearches}
                      className="text-xs font-semibold text-orange-600 hover:underline"
                    >
                      {t('common.clearAll')}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {recentSearches.map((recent) => {
                      const idx = actionIndexById.get(`recent-${recent}`) ?? -1
                      const isActive = idx !== -1 && idx === activeIndex
                      return (
                        <div
                          key={recent}
                          ref={idx !== -1 ? setItemRef(idx) : undefined}
                          onMouseEnter={() => {
                            if (idx !== -1) setActiveIndex(idx)
                          }}
                          className={`inline-flex items-center rounded-xl border transition ${
                            isActive
                              ? 'border-orange-500 bg-orange-50 ring-2 ring-orange-500/15'
                              : 'border-stone-200 bg-white hover:border-orange-300 hover:bg-orange-50/40'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => triggerImmediateSearch(recent)}
                            className={`inline-flex items-center gap-1.5 py-1.5 pl-3 pr-1.5 text-xs font-medium ${
                              isActive ? 'text-orange-700' : 'text-stone-700'
                            }`}
                          >
                            <Clock className="h-3.5 w-3.5 text-stone-400" />
                            <span>{recent}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => removeRecentSearch(recent)}
                            aria-label={t('search.removeRecent', { query: recent })}
                            className="rounded-r-xl p-1.5 text-stone-400 transition hover:text-red-600"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Typing State */}
          {trimmed && (
            <div className="space-y-4">
              {/* Loading Skeleton */}
              {showSkeleton && (
                <div className="skeleton-calm space-y-2.5">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div
                      key={i}
                      className="flex items-center gap-3 rounded-xl border border-stone-100 bg-stone-50/60 p-2.5"
                    >
                      <div className="h-12 w-12 shrink-0 rounded-xl bg-stone-200/70" />
                      <div className="flex-1 space-y-2">
                        <div className="h-3.5 w-3/5 rounded bg-stone-200/70" />
                        <div className="h-3 w-1/3 rounded bg-stone-100" />
                      </div>
                      <div className="h-4 w-20 rounded bg-orange-100" />
                    </div>
                  ))}
                </div>
              )}

              {/* Error State */}
              {error && (
                <div className="flex flex-col items-center justify-center gap-2.5 rounded-xl border border-red-200 bg-red-50/50 px-4 py-6 text-center">
                  <p className="text-sm font-medium text-red-700">{error}</p>
                  <button
                    type="button"
                    onClick={() => setRetryToken((prev) => prev + 1)}
                    className="rounded-lg bg-orange-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-orange-700"
                  >
                    {t('common.retry')}
                  </button>
                </div>
              )}

              {/* Product Results */}
              {!error && products.length > 0 && (
                <div className={isPending ? 'opacity-70 transition-opacity' : 'transition-opacity'}>
                  <p className="mb-2 text-xs font-bold uppercase tracking-wider text-stone-500">
                    {t('search.productsTitle')}
                  </p>
                  <div className="space-y-1">
                    {products.map((product) => {
                      const idx = actionIndexById.get(`product-${product.id}`) ?? -1
                      const isActive = idx !== -1 && idx === activeIndex
                      const displayName = getLocalizedProductName(
                        product.name,
                        product.productTranslations,
                        lang
                      )
                      const discount = getDiscountPercent(product.basePrice, product.virtualPrice)
                      const brandName = brandNameById.get(product.brandId) ?? t('common.official')

                      return (
                        <button
                          key={product.id}
                          ref={idx !== -1 ? setItemRef(idx) : undefined}
                          type="button"
                          onMouseEnter={() => {
                            if (idx !== -1) setActiveIndex(idx)
                          }}
                          onClick={() => navigateAndClose(`/products/${product.id}`, trimmed)}
                          className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-left transition ${
                            isActive
                              ? 'border-orange-300 bg-orange-50/80 ring-1 ring-orange-500/20'
                              : 'border-transparent hover:bg-stone-50'
                          }`}
                        >
                          <ProductImage
                            src={product.images?.[0]}
                            alt={displayName}
                            seed={product.id}
                            compact
                            className="h-12 w-12 shrink-0 ring-1 ring-stone-200/70"
                            roundedClass="rounded-xl"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-stone-900">
                              {highlightMatch(displayName, trimmed)}
                            </p>
                            <div className="mt-0.5 flex items-center gap-2">
                              <span className="truncate text-xs text-stone-500">{brandName}</span>
                              {discount !== null && (
                                <span className="rounded bg-orange-100 px-1.5 py-0.5 text-[10px] font-bold text-orange-700">
                                  -{discount}%
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="text-sm font-bold text-orange-600">
                              {formatCurrency(product.basePrice, lang)}
                            </p>
                            {discount !== null && (
                              <p className="text-[11px] text-stone-400 line-through">
                                {formatCurrency(product.virtualPrice, lang)}
                              </p>
                            )}
                          </div>
                          {isActive && (
                            <CornerDownLeft className="h-4 w-4 shrink-0 text-orange-600" />
                          )}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Quick Category & Brand Filters */}
              {!error && hasQuickFilters && (
                <div className={products.length > 0 ? 'border-t border-stone-100 pt-3.5' : ''}>
                  <p className="mb-2 text-xs font-bold uppercase tracking-wider text-stone-500">
                    {t('search.filtersTitle')}
                  </p>
                  <div className="space-y-1">
                    {quickFilters.categories.map(({ cat, name }) => {
                      const idx = actionIndexById.get(`cat-${cat.id}`) ?? -1
                      const isActive = idx !== -1 && idx === activeIndex
                      return (
                        <button
                          key={`cat-${cat.id}`}
                          ref={idx !== -1 ? setItemRef(idx) : undefined}
                          type="button"
                          onMouseEnter={() => {
                            if (idx !== -1) setActiveIndex(idx)
                          }}
                          onClick={() => navigateAndClose(`/?categories=${cat.id}`)}
                          className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-left transition ${
                            isActive
                              ? 'border-orange-300 bg-orange-50/80 ring-1 ring-orange-500/20'
                              : 'border-transparent hover:bg-stone-50'
                          }`}
                        >
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-orange-50 text-orange-600">
                            <Layers className="h-3.5 w-3.5" />
                          </span>
                          <span className="min-w-0 flex-1 truncate text-sm font-medium text-stone-800">
                            {highlightMatch(name, trimmed)}
                          </span>
                          <span className="rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-500">
                            {t('search.categoryBadge')}
                          </span>
                        </button>
                      )
                    })}

                    {quickFilters.brands.map((group) => {
                      const idx = actionIndexById.get(`brand-${group.key}`) ?? -1
                      const isActive = idx !== -1 && idx === activeIndex
                      const logoUrl = getValidImageUrl(group.logo)
                      const params = new URLSearchParams()
                      for (const id of group.ids) {
                        params.append('brandIds', String(id))
                      }

                      return (
                        <button
                          key={`brand-${group.key}`}
                          ref={idx !== -1 ? setItemRef(idx) : undefined}
                          type="button"
                          onMouseEnter={() => {
                            if (idx !== -1) setActiveIndex(idx)
                          }}
                          onClick={() => navigateAndClose(`/?${params.toString()}`)}
                          className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-left transition ${
                            isActive
                              ? 'border-orange-300 bg-orange-50/80 ring-1 ring-orange-500/20'
                              : 'border-transparent hover:bg-stone-50'
                          }`}
                        >
                          {logoUrl ? (
                            <img
                              src={logoUrl}
                              alt=""
                              className="h-7 w-7 shrink-0 rounded-lg bg-white object-contain p-0.5 ring-1 ring-stone-200/70"
                            />
                          ) : (
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-stone-100 text-stone-500">
                              <Tag className="h-3.5 w-3.5" />
                            </span>
                          )}
                          <span className="min-w-0 flex-1 truncate text-sm font-medium text-stone-800">
                            {highlightMatch(group.name, trimmed)}
                          </span>
                          <span className="rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-500">
                            {t('search.brandBadge')}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Empty Results + Pivot Suggestions */}
              {showEmptyResults && (
                <div className="rounded-xl border border-stone-100 bg-stone-50/60 px-4 py-6 text-center">
                  <p className="text-sm font-bold text-stone-900">
                    {t('search.emptyTitle', { query: trimmed })}
                  </p>
                  <p className="mt-1 text-xs text-stone-500">{t('search.emptyDesc')}</p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    {suggestedKeywords.map((kw) => {
                      const idx = actionIndexById.get(`empty-suggest-${kw.id}`) ?? -1
                      const isActive = idx !== -1 && idx === activeIndex
                      return (
                        <button
                          key={kw.id}
                          ref={idx !== -1 ? setItemRef(idx) : undefined}
                          type="button"
                          onMouseEnter={() => {
                            if (idx !== -1) setActiveIndex(idx)
                          }}
                          onClick={() => triggerImmediateSearch(kw.label)}
                          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                            isActive
                              ? 'border-orange-500 bg-orange-50 text-orange-700 ring-2 ring-orange-500/15'
                              : 'border-stone-200 bg-white text-stone-700 hover:border-orange-300 hover:bg-orange-50/60 hover:text-orange-700'
                          }`}
                        >
                          {kw.icon}
                          <span>{kw.label}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* View All Results Row */}
              {showViewAll && (() => {
                const idx = actionIndexById.get('view-all') ?? -1
                const isActive = idx !== -1 && idx === activeIndex
                return (
                  <div className="border-t border-stone-100 pt-2">
                    <button
                      ref={idx !== -1 ? setItemRef(idx) : undefined}
                      type="button"
                      onMouseEnter={() => {
                        if (idx !== -1) setActiveIndex(idx)
                      }}
                      onClick={() => submitFullSearch(trimmed)}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm font-semibold transition ${
                        isActive
                          ? 'border-orange-400 bg-orange-50 text-orange-700'
                          : 'border-stone-200/80 bg-stone-50/80 text-stone-700 hover:border-orange-300 hover:bg-orange-50/60 hover:text-orange-700'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2 truncate">
                        <Search className="h-4 w-4 shrink-0 text-orange-600" />
                        <span className="truncate">{t('search.viewAll', { query: trimmed })}</span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5">
                        {totalItems > 0 && (
                          <span className="rounded-md bg-orange-100 px-2 py-0.5 text-[11px] font-bold text-orange-700">
                            {totalItems}
                          </span>
                        )}
                        <ArrowRight className="h-4 w-4 text-orange-600" />
                      </span>
                    </button>
                  </div>
                )
              })()}
            </div>
          )}
        </div>

        {/* Footer Bar */}
        <div className="flex items-center justify-between border-t border-stone-200/80 bg-stone-50/70 px-5 py-3 text-xs text-stone-500">
          <div className="flex items-center gap-4">
            <span className="hidden items-center gap-1.5 sm:inline-flex">
              <kbd className="inline-flex h-5.5 min-w-5.5 items-center justify-center rounded-md border border-stone-200 bg-white px-1 font-sans text-[11px] font-medium text-stone-500 shadow-[0_1px_0_rgba(0,0,0,0.05)]">
                <ArrowUp className="h-3 w-3" />
              </kbd>
              <kbd className="inline-flex h-5.5 min-w-5.5 items-center justify-center rounded-md border border-stone-200 bg-white px-1 font-sans text-[11px] font-medium text-stone-500 shadow-[0_1px_0_rgba(0,0,0,0.05)]">
                <ArrowDown className="h-3 w-3" />
              </kbd>
              <span>{t('search.hintNavigate')}</span>
            </span>

            <span className="hidden items-center gap-1.5 sm:inline-flex">
              <kbd className="inline-flex h-5.5 min-w-5.5 items-center justify-center rounded-md border border-stone-200 bg-white px-1.5 font-sans text-[11px] font-medium text-stone-500 shadow-[0_1px_0_rgba(0,0,0,0.05)]">
                <CornerDownLeft className="h-3 w-3" />
              </kbd>
              <span>{t('search.hintSelect')}</span>
            </span>

            <span className="inline-flex items-center gap-1.5">
              <kbd className="inline-flex h-5.5 min-w-5.5 items-center justify-center rounded-md border border-stone-200 bg-white px-1.5 font-sans text-[11px] font-medium text-stone-500 shadow-[0_1px_0_rgba(0,0,0,0.05)]">
                ESC
              </kbd>
              <span>{t('search.hintClose')}</span>
            </span>
          </div>

          <span className="text-xs font-bold tracking-tight text-stone-500">
            Nopiko <span className="text-orange-600">Ecom</span>
          </span>
        </div>
      </div>
    </div>,
    document.body
  )
}
