import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react'

export type ToastVariant = 'success' | 'error' | 'info' | 'warning'

interface ToastItem {
  id: number
  message: string
  variant: ToastVariant
}

interface ToastContextValue {
  showToast: (message: string, variant?: ToastVariant) => void
  success: (message: string) => void
  error: (message: string) => void
  info: (message: string) => void
  warning: (message: string) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

let nextToastId = 1

const VARIANT_STYLES: Record<ToastVariant, { container: string; icon: typeof CheckCircle2; iconClass: string }> = {
  success: {
    container: 'bg-white border-emerald-200 text-stone-800',
    icon: CheckCircle2,
    iconClass: 'text-emerald-600'
  },
  error: {
    container: 'bg-white border-red-200 text-stone-800',
    icon: AlertCircle,
    iconClass: 'text-red-600'
  },
  warning: {
    container: 'bg-white border-amber-200 text-stone-800',
    icon: AlertTriangle,
    iconClass: 'text-amber-600'
  },
  info: {
    container: 'bg-white border-sky-200 text-stone-800',
    icon: Info,
    iconClass: 'text-sky-600'
  }
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const showToast = useCallback(
    (message: string, variant: ToastVariant = 'info') => {
      const id = nextToastId++
      setToasts((prev) => [...prev.slice(-4), { id, message, variant }])
      window.setTimeout(() => dismiss(id), 3800)
    },
    [dismiss]
  )

  const success = useCallback((m: string) => showToast(m, 'success'), [showToast])
  const error = useCallback((m: string) => showToast(m, 'error'), [showToast])
  const info = useCallback((m: string) => showToast(m, 'info'), [showToast])
  const warning = useCallback((m: string) => showToast(m, 'warning'), [showToast])

  const value = useMemo<ToastContextValue>(
    () => ({
      showToast,
      success,
      error,
      info,
      warning
    }),
    [showToast, success, error, info, warning]
  )

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed right-4 top-20 z-50 flex w-full max-w-sm flex-col gap-2.5"
      >
        {toasts.map((toast) => {
          const style = VARIANT_STYLES[toast.variant]
          const Icon = style.icon
          return (
            <div
              key={toast.id}
              className={`animate-toast pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 shadow-lg shadow-stone-900/10 ${style.container}`}
            >
              <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${style.iconClass}`} />
              <p className="flex-1 text-sm leading-relaxed">{toast.message}</p>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                aria-label="Đóng thông báo"
                className="rounded-lg p-1 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext)
  if (!ctx) {
    throw new Error('useToast must be used inside ToastProvider')
  }
  return ctx
}
