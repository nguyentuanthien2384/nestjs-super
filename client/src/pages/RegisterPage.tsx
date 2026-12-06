import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { Eye, EyeOff, KeyRound, Loader2, Lock, Mail, Phone, User, UserPlus } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { getApiErrorMessage } from '../lib/format'
import { useI18n } from '../lib/i18n'
import http from '../lib/http'

export default function RegisterPage() {
  const navigate = useNavigate()
  const { isAuthenticated } = useAuth()
  const { lang, t } = useI18n()
  const toast = useToast()

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/', { replace: true })
    }
  }, [isAuthenticated, navigate])

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [phoneNumber, setPhoneNumber] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  const [sendingOtp, setSendingOtp] = useState(false)
  const [otpCooldown, setOtpCooldown] = useState(0)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (otpCooldown <= 0) return
    const timer = window.setInterval(() => {
      setOtpCooldown((prev) => (prev <= 1 ? 0 : prev - 1))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [otpCooldown])

  const handleSendOtp = async () => {
    const cleanEmail = email.trim()
    if (!cleanEmail) {
      toast.warning(t('auth.enterEmailFirstShort'))
      return
    }
    setSendingOtp(true)
    setError(null)
    try {
      await http.post('/auth/otp', {
        email: cleanEmail,
        type: 'REGISTER'
      })
      setOtpCooldown(60)
      toast.success(t('auth.registerOtpSent'))
    } catch (err) {
      const msg = getApiErrorMessage(err, t('profile.otpSendFailed'), lang)
      setError(msg)
      toast.error(msg)
    } finally {
      setSendingOtp(false)
    }
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)

    if (code.trim().length !== 6) {
      setError(t('auth.otp6Invalid'))
      return
    }
    if (phoneNumber.trim().length < 9 || phoneNumber.trim().length > 15) {
      setError(t('profile.phoneInvalid'))
      return
    }
    if (password.length < 6) {
      setError(t('profile.passwordMin'))
      return
    }
    if (password !== confirmPassword) {
      setError(t('profile.passwordMismatch'))
      return
    }

    setIsSubmitting(true)
    try {
      await http.post('/auth/register', {
        name: name.trim(),
        email: email.trim(),
        phoneNumber: phoneNumber.trim(),
        password,
        confirmPassword,
        code: code.trim()
      })
      toast.success(t('auth.registerSuccess'))
      navigate('/login')
    } catch (err) {
      setError(getApiErrorMessage(err, t('auth.registerFailed'), lang))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-[72vh] items-center justify-center py-2">
      <div className="w-full max-w-md rounded-3xl border border-stone-200/80 bg-white p-7 shadow-xl shadow-stone-900/5 sm:p-9">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-500 to-orange-600 text-white shadow-md shadow-orange-600/25">
            <UserPlus className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-stone-900">
            {t('auth.registerTitle')}
          </h1>
          <p className="mt-1 text-sm text-stone-500">{t('auth.registerSubtitle')}</p>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone-600">
              {t('profile.fullName')}
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                required
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t('cart.receiverNamePlaceholder')}
                className="h-10.5 w-full rounded-xl border border-stone-200 bg-stone-50 pl-10 pr-3.5 text-sm focus:border-orange-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/15"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone-600">Email</label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="h-10.5 w-full rounded-xl border border-stone-200 bg-stone-50 pl-10 pr-3 text-sm focus:border-orange-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/15"
                />
              </div>
              <button
                type="button"
                disabled={sendingOtp || otpCooldown > 0}
                onClick={() => void handleSendOtp()}
                className="inline-flex h-10.5 shrink-0 items-center gap-1.5 rounded-xl border border-orange-200 bg-orange-50 px-3 text-xs font-bold text-orange-700 transition hover:bg-orange-100 disabled:opacity-50"
              >
                {sendingOtp && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {otpCooldown > 0
                  ? t('profile.resendCooldown', { sec: otpCooldown })
                  : t('profile.sendOtp')}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-stone-600">
                {t('auth.otpEmail')}
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\s/g, ''))}
                  placeholder="123456"
                  className="h-10.5 w-full rounded-xl border border-stone-200 bg-stone-50 pl-9 pr-3 font-mono text-sm tracking-widest focus:border-orange-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/15"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-stone-600">
                {t('auth.phoneLabel')}
              </label>
              <div className="relative">
                <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  type="tel"
                  required
                  minLength={9}
                  maxLength={15}
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="0909123456"
                  className="h-10.5 w-full rounded-xl border border-stone-200 bg-stone-50 pl-9 pr-3 text-sm focus:border-orange-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/15"
                />
              </div>
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-semibold text-stone-600">
                {t('auth.passwordLabel')}
              </label>
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-stone-400 hover:text-stone-700"
              >
                {showPassword ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                {showPassword ? t('common.hide') : t('common.show')}
              </button>
            </div>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                maxLength={100}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t('auth.min6Chars')}
                className="h-10.5 w-full rounded-xl border border-stone-200 bg-stone-50 pl-10 pr-3.5 text-sm focus:border-orange-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/15"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone-600">
              {t('auth.confirmPassword')}
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                maxLength={100}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder={t('auth.reenterPassword')}
                className="h-10.5 w-full rounded-xl border border-stone-200 bg-stone-50 pl-10 pr-3.5 text-sm focus:border-orange-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/15"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-orange-600 text-sm font-bold text-white shadow-md shadow-orange-600/20 transition hover:bg-orange-700 disabled:opacity-50"
          >
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {t('auth.registerBtn')}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-stone-500">
          {t('auth.alreadyHaveAccount')}{' '}
          <Link to="/login" className="font-bold text-orange-600 hover:underline">
            {t('auth.loginTitle')}
          </Link>
        </p>
      </div>
    </div>
  )
}
