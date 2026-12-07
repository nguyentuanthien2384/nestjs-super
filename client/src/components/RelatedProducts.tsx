import { useEffect, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router'
import { formatCurrency, getLocalizedProductName } from '../lib/format'
import http from '../lib/http'
import { useI18n } from '../lib/i18n'
import type { PaginatedRes, Product } from '../types/api'
import ProductImage from './ProductImage'

interface RelatedProductsProps {
  productId: number
  categoryId: number
}

export default function RelatedProducts({ productId, categoryId }: RelatedProductsProps) {
  const { lang, t } = useI18n()
  const [products, setProducts] = useState<Product[]>([])

  useEffect(() => {
    const controller = new AbortController()
    http.get<PaginatedRes<Product>>('/products', {
      signal: controller.signal,
      params: { categories: [categoryId], limit: 5, sortBy: 'sale', orderBy: 'desc' }
    }).then(({ data }) => {
      if (!controller.signal.aborted) {
        setProducts(data.data.filter((product) => product.id !== productId).slice(0, 4))
      }
    }).catch(() => {
      if (!controller.signal.aborted) setProducts([])
    })
    return () => controller.abort()
  }, [categoryId, productId, lang])

  if (products.length === 0) return null

  return (
    <section aria-labelledby="related-products-title" className="rounded-3xl border border-stone-200/80 bg-white p-5 sm:p-7">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 id="related-products-title" className="text-lg font-bold text-stone-900">{t('product.relatedTitle')}</h2>
        <Link
          to={`/?categories=${categoryId}`}
          onClick={() => window.scrollTo(0, 0)}
          className="inline-flex items-center gap-1 text-sm font-semibold text-orange-700 hover:underline"
        >
          {t('product.relatedViewCategory')}
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        {products.map((product) => {
          const name = getLocalizedProductName(product.name, product.productTranslations, lang)
          return (
            <Link
              key={product.id}
              to={`/products/${product.id}`}
              className="group min-w-0 overflow-hidden rounded-2xl border border-stone-200 bg-white transition hover:border-orange-300"
            >
              <ProductImage src={product.images[0]} alt="" seed={product.id} className="aspect-square w-full" roundedClass="rounded-none" />
              <div className="space-y-1 p-3">
                <p className="line-clamp-2 text-sm font-semibold text-stone-900 group-hover:text-orange-700">{name}</p>
                <p className="text-sm font-bold text-orange-700">{formatCurrency(product.basePrice, lang)}</p>
              </div>
            </Link>
          )
        })}
      </div>
    </section>
  )
}
