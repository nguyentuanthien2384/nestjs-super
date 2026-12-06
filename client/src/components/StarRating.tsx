import { useState } from 'react'
import { Star } from 'lucide-react'

interface StarRatingProps {
  value: number
  onChange?: (rating: number) => void
  size?: 'sm' | 'md' | 'lg'
  showLabel?: boolean
  showValue?: boolean
}

const SIZE_MAP = {
  sm: 'h-3.5 w-3.5',
  md: 'h-4.5 w-4.5',
  lg: 'h-6 w-6'
}

const LABELS = ['', 'Tệ', 'Không hài lòng', 'Bình thường', 'Hài lòng', 'Tuyệt vời']

export default function StarRating({
  value,
  onChange,
  size = 'md',
  showLabel = false,
  showValue = false
}: StarRatingProps) {
  const [hovered, setHovered] = useState<number | null>(null)
  const active = hovered ?? value
  const iconClass = SIZE_MAP[size]

  return (
    <div className="inline-flex items-center gap-1">
      <div className="inline-flex items-center gap-0.5" onMouseLeave={() => setHovered(null)}>
        {[1, 2, 3, 4, 5].map((star) => {
          const filled = star <= Math.round(active)
          if (onChange) {
            return (
              <button
                key={star}
                type="button"
                onClick={() => onChange(star)}
                onMouseEnter={() => setHovered(star)}
                aria-label={`${star} sao`}
                className="rounded p-0.5 transition hover:scale-110 focus:outline-none"
              >
                <Star
                  className={`${iconClass} transition-colors ${
                    filled ? 'fill-amber-400 text-amber-400' : 'text-stone-300'
                  }`}
                />
              </button>
            )
          }
          return (
            <Star
              key={star}
              className={`${iconClass} ${filled ? 'fill-amber-400 text-amber-400' : 'text-stone-300'}`}
            />
          )
        })}
      </div>
      {showValue && active > 0 && (
        <span className="ml-1 text-xs font-bold text-stone-800">{active.toFixed(1)}</span>
      )}
      {showLabel && active >= 1 && active <= 5 && (
        <span className="ml-1.5 text-xs font-medium text-amber-700">{LABELS[Math.round(active)]}</span>
      )}
    </div>
  )
}

