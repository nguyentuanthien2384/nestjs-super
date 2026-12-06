import { useEffect, useState } from 'react'
import { Footprints, Package, Shirt, ShoppingBag, Smartphone, Sparkles } from 'lucide-react'
import { getValidImageUrl } from '../lib/format'

interface ProductImageProps {
  src?: string | null
  alt: string
  seed?: number
  className?: string
  compact?: boolean
  iconClassName?: string
  roundedClass?: string
}

const PALETTES = [
  { bg: 'from-orange-50 via-amber-50 to-stone-100', accent: 'text-orange-600/80', ring: 'bg-orange-500/10' },
  { bg: 'from-stone-100 via-orange-50/70 to-rose-50', accent: 'text-rose-600/75', ring: 'bg-rose-500/10' },
  { bg: 'from-amber-50 via-yellow-50/60 to-orange-100/70', accent: 'text-amber-700/75', ring: 'bg-amber-500/10' },
  { bg: 'from-slate-100 via-stone-100 to-zinc-200/70', accent: 'text-slate-600/80', ring: 'bg-slate-500/10' },
  { bg: 'from-emerald-50/80 via-teal-50/50 to-stone-100', accent: 'text-emerald-700/75', ring: 'bg-emerald-500/10' },
  { bg: 'from-sky-50/80 via-indigo-50/50 to-stone-100', accent: 'text-sky-700/75', ring: 'bg-sky-500/10' }
]

function pickIcon(alt: string) {
  const lower = alt.toLowerCase()
  if (lower.includes('giày') || lower.includes('shoe') || lower.includes('nike') || lower.includes('adidas') || lower.includes('bitis')) {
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
  seed = 0,
  className = 'h-full w-full',
  compact = false,
  iconClassName,
  roundedClass = ''
}: ProductImageProps) {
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
        loading="lazy"
        onError={() => setFailed(true)}
        className={`object-cover ${roundedClass} ${className}`}
      />
    )
  }

  const palette = PALETTES[Math.abs(seed) % PALETTES.length]
  const Icon = pickIcon(alt)
  const shortTag = alt.trim().slice(0, 18)
  const isCompact = compact || Boolean(iconClassName && /\b(h-[456]|w-[456])\b/.test(iconClassName))
  const resolvedIconClass = iconClassName ?? (isCompact ? 'h-4 w-4' : 'h-8 w-8')

  return (
    <div
      role="img"
      aria-label={alt}
      className={`relative flex flex-col items-center justify-center overflow-hidden bg-gradient-to-br ${palette.bg} ${roundedClass} ${className}`}
    >
      {/* Subtle decorative circles */}
      <div className={`pointer-events-none absolute -right-6 -top-6 h-24 w-24 rounded-full ${palette.ring}`} />
      <div className={`pointer-events-none absolute -bottom-8 -left-8 h-28 w-28 rounded-full ${palette.ring}`} />

      <div
        className={`relative flex items-center justify-center rounded-2xl bg-white/80 shadow-sm ring-1 ring-black/5 backdrop-blur-xs ${
          isCompact ? 'h-9 w-9 rounded-lg' : 'h-16 w-16'
        }`}
      >
        <Icon className={`${resolvedIconClass} ${palette.accent}`} strokeWidth={1.65} />
      </div>

      {!isCompact && shortTag && (
        <div className="relative mt-3 flex max-w-[82%] items-center gap-1 rounded-full bg-white/75 px-3 py-1 text-[11px] font-medium text-stone-600 ring-1 ring-black/5">
          <Sparkles className="h-3 w-3 shrink-0 text-orange-500" />
          <span className="truncate">{shortTag}</span>
        </div>
      )}
    </div>
  )
}

