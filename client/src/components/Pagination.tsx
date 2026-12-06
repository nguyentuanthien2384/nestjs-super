import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useI18n } from '../lib/i18n'

interface PaginationProps {
  page: number
  totalPages: number
  onPageChange: (page: number) => void
}

function buildPages(current: number, total: number): Array<number | 'ellipsis'> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1)
  }
  const pages: Array<number | 'ellipsis'> = [1]
  if (current > 3) pages.push('ellipsis')
  const start = Math.max(2, current - 1)
  const end = Math.min(total - 1, current + 1)
  for (let p = start; p <= end; p++) pages.push(p)
  if (current < total - 2) pages.push('ellipsis')
  pages.push(total)
  return pages
}

export default function Pagination({ page, totalPages, onPageChange }: PaginationProps) {
  const { t } = useI18n()
  if (totalPages <= 1) return null

  const items = buildPages(page, totalPages)

  return (
    <nav aria-label={t('pagination.aria')} className="mt-8 flex items-center justify-center gap-1.5">
      <button
        type="button"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
        className="inline-flex h-9 items-center gap-1 rounded-lg border border-stone-200 bg-white px-3 text-sm font-medium text-stone-700 transition hover:border-stone-300 hover:bg-stone-50 disabled:opacity-45"
      >
        <ChevronLeft className="h-4 w-4" />
        <span className="hidden sm:inline">{t('pagination.prev')}</span>
      </button>

      {items.map((item, idx) =>
        item === 'ellipsis' ? (
          <span key={`e-${idx}`} className="px-2 text-sm text-stone-400">
            …
          </span>
        ) : (
          <button
            key={item}
            type="button"
            onClick={() => onPageChange(item)}
            aria-current={item === page ? 'page' : undefined}
            className={`h-9 min-w-9 rounded-lg px-3 text-sm font-semibold transition ${
              item === page
                ? 'bg-orange-600 text-white shadow-sm shadow-orange-600/25'
                : 'border border-stone-200 bg-white text-stone-700 hover:border-orange-300 hover:text-orange-600'
            }`}
          >
            {item}
          </button>
        )
      )}

      <button
        type="button"
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
        className="inline-flex h-9 items-center gap-1 rounded-lg border border-stone-200 bg-white px-3 text-sm font-medium text-stone-700 transition hover:border-stone-300 hover:bg-stone-50 disabled:opacity-45"
      >
        <span className="hidden sm:inline">{t('pagination.next')}</span>
        <ChevronRight className="h-4 w-4" />
      </button>
    </nav>
  )
}

