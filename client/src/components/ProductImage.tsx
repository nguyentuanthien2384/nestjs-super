import { useEffect, useState } from 'react'
import { Footprints, Package, Shirt, ShoppingBag, Smartphone } from 'lucide-react'
import { getValidImageUrl } from '../lib/format'
import { useI18n } from '../lib/i18n'

interface ProductImageProps {
  src?: string | null
  alt: string
  seed?: number
  className?: string
  compact?: boolean
  iconClassName?: string
  roundedClass?: string
  loading?: 'lazy' | 'eager'
}

function pickIcon(alt: string) {
  const lower = alt.toLowerCase()
  if (
    lower.includes('giày') ||
    lower.includes('shoe') ||
    lower.includes('nike') ||
    lower.includes('adidas') ||
    lower.includes('bitis')
  ) {
    return Footprints
  }
  if (lower.includes('điện thoại') || lower.includes('phone') || lower.includes('thiết bị')) {
    return Smartphone
  }
  if (lower.includes('áo') || lower.includes('quần') || lower.includes('thời trang') || lower.includes('jean')) {
    return Shirt
  }
  if (lower.includes('shop') || lower.includes('hàng')) {
    return ShoppingBag
  }
  return Package
}

export default function ProductImage({
  src,
  alt,
  className = 'h-full w-full',
  compact = false,
  iconClassName,
  roundedClass = '',
  loading = 'lazy'
}: ProductImageProps) {
  const { t } = useI18n()
  const validUrl = getValidImageUrl(src)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
  }, [validUrl])

  if (validUrl && !failed) {
    return (
      <img
        src={validUrl}
        alt={alt}
        loading={loading}
        decoding="async"
        onError={() => setFailed(true)}
        className={`object-cover ${roundedClass} ${className}`}
      />
    )
  }

  const Icon = pickIcon(alt)
  const isCompact = compact || Boolean(iconClassName && /\b(h-[456]|w-[456])\b/.test(iconClassName))
  const resolvedIconClass = iconClassName ?? (isCompact ? 'h-4 w-4' : 'h-7 w-7')

  return (
    <div
      role="img"
      aria-label={alt}
      className={`relative flex flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-stone-50 to-stone-100/90 ${roundedClass} ${className}`}
    >
      <div
        className={`flex items-center justify-center text-stone-400 ${
          isCompact
            ? 'h-full w-full bg-stone-100'
            : 'h-14 w-14 rounded-2xl bg-white/90 shadow-xs ring-1 ring-stone-200/80'
        }`}
      >
        <Icon className={resolvedIconClass} strokeWidth={1.5} />
      </div>

      {!isCompact && (
        <span className="mt-2.5 text-[11px] font-medium text-stone-400">{t('image.empty')}</span>
      )}
    </div>
  )
}
