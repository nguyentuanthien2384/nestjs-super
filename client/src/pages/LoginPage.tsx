import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  ShoppingBag
} from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { getApiErrorMessage, getSafeRedirectPath, parseApiError } from '../lib/format'
import { useI18n } from '../lib/i18n'
import http from '../lib/http'
import type { AuthTokensRes } from '../types/api'

export default function LoginPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { setTokens, isAuthenticated } = useAuth()
  const { lang, t } = useI18n()
  const toast = useToast()

  const redirectTo = getSafeRedirectPath(searchParams.get('redirect'))

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  // Optional 2FA / Email OTP
  const [show2fa, setShow2fa] = useState(false)
  const [twoFactorType, setTwoFactorType] = useState<'totp' | 'otp'>('totp')
  const [twoFactorCode, setTwoFactorCode] = useState('')
  const [sendingOtp, setSendingOtp] = useState(false)
  const [otpCooldown, setOtpCooldown] = useState(0)

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (isAuthenticated) {
      navigate(redirectTo, { replace: true })
    }
  }, [isAuthenticated, navigate, redirectTo])

  useEffect(() => {
    if (otpCooldown <= 0) return
    const timer = window.setInterval(() => {
      setOtpCooldown((prev) => (prev <= 1 ? 0 : prev - 1))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [otpCooldown])

  const handleSendLoginOtp = async () => {
    const cleanEmail = email.trim()
    if (!cleanEmail) {
      toast.warning(t('auth.enterEmailFirst'))
      return
    }
    setSendingOtp(true)
    try {
      await http.post('/auth/otp', {
        email: cleanEmail,
        type: 'LOGIN'
      })
      setOtpCooldown(60)
      toast.success(t('auth.loginOtpSent'))
    } catch (err) {
      toast.error(getApiErrorMessage(err, t('profile.otpSendFailed'), lang))
    } finally {
      setSendingOtp(false)
    }
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)

    const payload: { email: string; password: string; totpCode?: string; code?: string } = {
      email: email.trim(),
      password
    }

    const clean2fa = twoFactorCode.trim()
    if (show2fa && clean2fa) {
      if (clean2fa.length !== 6) {
        setError(t('auth.code6Chars'))
        return
      }
      if (twoFactorType === 'totp') payload.totpCode = clean2fa
      else payload.code = clean2fa
    }

    setIsSubmitting(true)
    try {
      const res = await http.post<AuthTokensRes>('/auth/login', payload)
      await setTokens(res.data.accessToken, res.data.refreshToken)
      toast.success(t('auth.loginSuccess'))
      navigate(redirectTo, { replace: true })
    } catch (err) {
      const parsed = parseApiError(err, t('auth.loginFailed'), lang)
      setError(parsed.message)
      if (
        parsed.rawCodes.some(
          (code) => code.includes('TOTP') || code.includes('InvalidTOTPAndCode')
        )
      ) {
        setShow2fa(true)
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleGoogleLogin = async () => {
    setError(null)
    setGoogleLoading(true)
    try {
      const res = await http.get<{ url: string }>('/auth/google-link')
      window.location.href = res.data.url
    } catch (err) {
      setError(getApiErrorMessage(err, t('auth.googleInitFailed'), lang))
      setGoogleLoading(false)
    }
  }

  return (
    <div className="flex min-h-[70vh] items-center justify-center py-2">
      <div className="w-full max-w-md rounded-3xl border border-stone-200/80 bg-white p-7 shadow-xl shadow-stone-900/5 sm:p-9">
        <div className="mb-7 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-500 to-orange-600 text-white shadow-md shadow-orange-600/25">
            <ShoppingBag className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-stone-900">
            {t('auth.loginTitle')}
          </h1>
          <p className="mt-1 text-sm text-stone-500">
            {t('auth.welcomeBack')} <strong className="text-stone-700">Nopiko Ecom</strong>
          </p>
        </div>

        {error && (
          <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone-600">Email</label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="h-11 w-full rounded-xl border border-stone-200 bg-stone-50 pl-10 pr-3.5 text-sm text-stone-900 focus:border-orange-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/15"
              />
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-semibold text-stone-600">
                {t('auth.passwordLabel')}
              </label>
              <Link
                to="/forgot-password"
                className="text-xs font-semibold text-orange-600 hover:underline"
              >
                {t('auth.forgotPassword')}
              </Link>
            </div>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="h-11 w-full rounded-xl border border-stone-200 bg-stone-50 pl-10 pr-10 text-sm text-stone-900 focus:border-orange-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/15"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-stone-400 hover:text-stone-700"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* Optional 2FA panel */}
          <div className="rounded-2xl border border-stone-200/80 bg-stone-50/70">
            <button
              type="button"
              onClick={() => setShow2fa((v) => !v)}
              className="flex w-full items-center justify-between px-3.5 py-2.5 text-xs font-semibold text-stone-600 hover:text-stone-900"
            >
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-orange-600" />
                {t('auth.has2faPrompt')}
              </span>
              {show2fa ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>

            {show2fa && (
              <div className="space-y-3 border-t border-stone-200/70 px-3.5 pb-3.5 pt-3">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setTwoFactorType('totp')
                      setTwoFactorCode('')
                    }}
                    className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                      twoFactorType === 'totp'
                        ? 'bg-orange-600 text-white'
                        : 'bg-white text-stone-600 ring-1 ring-stone-200'
                    }`}
                  >
                    {t('auth.totpApp')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTwoFactorType('otp')
                      setTwoFactorCode('')
                    }}
                    className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                      twoFactorType === 'otp'
                        ? 'bg-orange-600 text-white'
                        : 'bg-white text-stone-600 ring-1 ring-stone-200'
                    }`}
                  >
                    {t('auth.otpEmail')}
                  </button>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={twoFactorCode}
                    onChange={(e) => setTwoFactorCode(e.target.value.replace(/\s/g, ''))}
                    placeholder={t('auth.enter6Digits')}
                    className="h-9 flex-1 rounded-lg border border-stone-200 bg-white px-3 font-mono text-sm tracking-widest focus:border-orange-500 focus:outline-none"
                  />
                  {twoFactorType === 'otp' && (
                    <button
                      type="button"
                      disabled={sendingOtp || otpCooldown > 0}
                      onClick={() => void handleSendLoginOtp()}
                      className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-700 hover:bg-stone-100 disabled:opacity-50"
                    >
                      {sendingOtp && <Loader2 className="h-3 w-3 animate-spin" />}
                      {otpCooldown > 0 ? `${otpCooldown}s` : t('auth.sendOtpShort')}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-orange-600 text-sm font-bold text-white shadow-md shadow-orange-600/20 transition hover:bg-orange-700 disabled:opacity-50"
          >
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {t('auth.loginTitle')}
          </button>
        </form>

        <div className="my-5 flex items-center gap-3 text-xs text-stone-400">
          <div className="h-px flex-1 bg-stone-200" />
          <span>{t('common.or')}</span>
          <div className="h-px flex-1 bg-stone-200" />
        </div>

        <button
          type="button"
          disabled={googleLoading}
          onClick={() => void handleGoogleLogin()}
          className="inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-stone-200 bg-white text-sm font-semibold text-stone-700 transition hover:border-stone-300 hover:bg-stone-50 disabled:opacity-50"
        >
          {googleLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <svg className="h-4.5 w-4.5" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3a7.17 7.17 0 0 1-10.67-3.77H1.4v3.09A12 12 0 0 0 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.39 14.32a7.2 7.2 0 0 1 0-4.64V6.59H1.4a12 12 0 0 0 0 10.82l3.99-3.09Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.43-3.43C17.94 1.19 15.23 0 12 0A12 12 0 0 0 1.4 6.59l3.99 3.09A7.16 7.16 0 0 1 12 4.75Z"
              />
            </svg>
          )}
          {t('auth.loginWithGoogle')}
        </button>

        <p className="mt-6 text-center text-sm text-stone-500">
          {t('auth.noAccount')}{' '}
          <Link to="/register" className="font-bold text-orange-600 hover:underline">
            {t('auth.registerNow')}
          </Link>
        </p>
      </div>
    </div>
  )
}
