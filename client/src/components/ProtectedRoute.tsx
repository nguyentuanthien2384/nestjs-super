import { Navigate, useLocation } from 'react-router'
import { Loader2 } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import type { ReactNode } from 'react'

export default function ProtectedRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth()
  const location = useLocation()

  if (isLoading && isAuthenticated) {
    return (
      <div className="flex min-h-[55vh] flex-col items-center justify-center gap-3 text-stone-500">
        <Loader2 className="h-7 w-7 animate-spin text-orange-600" />
        <p className="text-sm font-medium">Đang tải thông tin tài khoản…</p>
      </div>
    )
  }

  if (!isAuthenticated) {
    const redirect = encodeURIComponent(location.pathname + location.search)
    return <Navigate to={`/login?redirect=${redirect}`} replace />
  }

  return <>{children}</>
}

