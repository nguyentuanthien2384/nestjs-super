import http from './http'
import type { Brand, Category, GetCategoriesRes, LangCode, PaginatedRes, Product } from '../types/api'

export interface CatalogMeta {
  categories: Category[]
  brands: Brand[]
}

interface CacheEntry<T> {
  timestamp: number
  data: T
}

interface StoredProductsEntry {
  queryKey: string
  timestamp: number
  data: PaginatedRes<Product>
}

const CACHE_TTL_MS = 5 * 60 * 1000
const META_STORAGE_PREFIX = 'nopiko_catalog_meta_v2:'
const PRODUCTS_STORAGE_PREFIX = 'nopiko_catalog_products_v1:'

const metaMemoryCache = new Map<LangCode, CacheEntry<CatalogMeta>>()
const metaInFlight = new Map<LangCode, Promise<CatalogMeta>>()

const productsMemoryCache = new Map<string, CacheEntry<PaginatedRes<Product>>>()
const productsInFlight = new Map<string, Promise<PaginatedRes<Product>>>()

function isFresh(timestamp: number): boolean {
  return typeof timestamp === 'number' && Date.now() - timestamp < CACHE_TTL_MS
}

export function getCachedCatalogMeta(lang: LangCode): CatalogMeta | null {
  const mem = metaMemoryCache.get(lang)
  if (mem && isFresh(mem.timestamp)) {
    return mem.data
  }

  try {
    const raw = sessionStorage.getItem(`${META_STORAGE_PREFIX}${lang}`)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<CacheEntry<CatalogMeta>> | null
    if (
      !parsed ||
      !isFresh(parsed.timestamp ?? 0) ||
      !parsed.data ||
      !Array.isArray(parsed.data.categories) ||
      !Array.isArray(parsed.data.brands)
    ) {
      return null
    }
    metaMemoryCache.set(lang, { timestamp: parsed.timestamp!, data: parsed.data })
    return parsed.data
  } catch {
    return null
  }
}

function saveCatalogMeta(lang: LangCode, data: CatalogMeta) {
  const entry: CacheEntry<CatalogMeta> = { timestamp: Date.now(), data }
  metaMemoryCache.set(lang, entry)
  try {
    sessionStorage.setItem(`${META_STORAGE_PREFIX}${lang}`, JSON.stringify(entry))
  } catch {
    // Ignore storage quota or private-browsing errors
  }
}

export function fetchCatalogMeta(lang: LangCode): Promise<CatalogMeta> {
  const existing = metaInFlight.get(lang)
  if (existing) return existing

  const promise = Promise.all([
    http.get<GetCategoriesRes>('/categories', { params: { all: true } }),
    http.get<PaginatedRes<Brand>>('/brands', { params: { page: 1, limit: 100 } })
  ])
    .then(([catRes, brandRes]) => {
      const data: CatalogMeta = {
        categories: catRes.data.data,
        brands: brandRes.data.data
      }
      saveCatalogMeta(lang, data)
      return data
    })
    .finally(() => {
      metaInFlight.delete(lang)
    })

  metaInFlight.set(lang, promise)
  return promise
}

export function getCachedProducts(lang: LangCode, queryKey: string): PaginatedRes<Product> | null {
  const fullKey = `${lang}:${queryKey}`
  const mem = productsMemoryCache.get(fullKey)
  if (mem && isFresh(mem.timestamp)) {
    return mem.data
  }

  try {
    const raw = sessionStorage.getItem(`${PRODUCTS_STORAGE_PREFIX}${lang}`)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<StoredProductsEntry> | null
    if (
      !parsed ||
      parsed.queryKey !== queryKey ||
      !isFresh(parsed.timestamp ?? 0) ||
      !parsed.data ||
      !Array.isArray(parsed.data.data)
    ) {
      return null
    }
    productsMemoryCache.set(fullKey, { timestamp: parsed.timestamp!, data: parsed.data })
    return parsed.data
  } catch {
    return null
  }
}

function saveProducts(lang: LangCode, queryKey: string, data: PaginatedRes<Product>) {
  const timestamp = Date.now()
  const fullKey = `${lang}:${queryKey}`
  productsMemoryCache.set(fullKey, { timestamp, data })
  try {
    const stored: StoredProductsEntry = { queryKey, timestamp, data }
    sessionStorage.setItem(`${PRODUCTS_STORAGE_PREFIX}${lang}`, JSON.stringify(stored))
  } catch {
    // Ignore storage quota or private-browsing errors
  }
}

export function fetchProductsDeduped(
  lang: LangCode,
  queryKey: string,
  params: Record<string, unknown>
): Promise<PaginatedRes<Product>> {
  const fullKey = `${lang}:${queryKey}`
  const existing = productsInFlight.get(fullKey)
  if (existing) return existing

  const promise = http
    .get<PaginatedRes<Product>>('/products', { params })
    .then((res) => {
      saveProducts(lang, queryKey, res.data)
      return res.data
    })
    .finally(() => {
      productsInFlight.delete(fullKey)
    })

  productsInFlight.set(fullKey, promise)
  return promise
}

export function invalidateCatalogCache() {
  metaMemoryCache.clear()
  productsMemoryCache.clear()
  try {
    for (const l of ['vi', 'en'] as const) {
      sessionStorage.removeItem(`${META_STORAGE_PREFIX}${l}`)
      sessionStorage.removeItem(`${PRODUCTS_STORAGE_PREFIX}${l}`)
    }
  } catch {
    // Ignore storage access errors
  }
}
