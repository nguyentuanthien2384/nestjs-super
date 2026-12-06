import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { AlertCircle, ArrowLeft, Loader2 } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { useI18n } from '../lib/i18n'

export default function OauthPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const { setTokens } = useAuth()
  const { t } = useI18n()
  const toast = useToast()
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const searchParams = new URLSearchParams(location.search)
    const accessToken = searchParams.get('accessToken')
    const refreshToken = searchParams.get('refreshToken')
    if (accessToken && refreshToken) {
      let active = true
      void setTokens(accessToken, refreshToken).then((profile) => {
        if (!active) return
        if (profile) {
          toast.success(t('auth.oauthSuccess'))
          navigate('/', { replace: true })
        } else {
          setError(t('auth.oauthProfileError'))
        }
      })
      return () => {
        active = false
      }
    } else {
      const errorMessage = searchParams.get('errorMessage')
      setError(errorMessage ?? t('auth.oauthDefaultError'))
    }
  }, [location.search, navigate, setTokens, toast, t])

  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="w-full max-w-md rounded-3xl border border-stone-200/80 bg-white p-8 text-center shadow-lg shadow-stone-900/5">
        {error ? (
          <>
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-600">
              <AlertCircle className="h-7 w-7" />
            </div>
            <h1 className="mt-4 text-lg font-extrabold text-stone-900">
              {t('auth.oauthFailedTitle')}
            </h1>
            <p className="mt-2 text-sm text-stone-600">{error}</p>
            <Link
              to="/login"
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-orange-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-orange-700"
            >
              <ArrowLeft className="h-4 w-4" />
              {t('auth.backToLogin')}
            </Link>
          </>
        ) : (
          <>
            <Loader2 className="mx-auto h-9 w-9 animate-spin text-orange-600" />
            <h1 className="mt-4 text-lg font-bold text-stone-900">{t('auth.oauthCompleting')}</h1>
            <p className="mt-1 text-sm text-stone-500">{t('auth.oauthWait')}</p>
          </>
        )}
      </div>
    </div>
  )
}
