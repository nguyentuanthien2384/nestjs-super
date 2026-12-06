import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { ChevronDown, Eye, EyeOff, Lock, Mail, ShieldCheck } from 'lucide-react'
import http from '../lib/http'
import { getApiErrorMessage } from '../lib/format'
import type { AuthTokensRes } from '../types/api'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'

export default function LoginPage() {
  const { setTokens } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  const [show2fa, setShow2fa] = useState(false)
  const [authMethod, setAuthMethod] = useState<'totp' | 'otp'>('totp')
  const [twoFaCode, setTwoFaCode] = useState('')
  const [sendingOtp, setSendingOtp] = useState(false)

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const rawRedirect = searchParams.get('redirect') || '/'
  const safeRedirect =
    rawRedirect.startsWith('/') && !rawRedirect.startsWith('//') ? rawRedirect : '/'

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const payload: Record<string, string> = {
        email: email.trim(),
        password,
      }
      const trimmedCode = twoFaCode.trim()
      if (show2fa && trimmedCode) {
        if (authMethod === 'totp') payload.totpCode = trimmedCode
        else payload.code = trimmedCode
      }

      const res = await http.post<AuthTokensRes>('/auth/login', payload)
      await setTokens(res.data.accessToken, res.data.refreshToken)
      toast.success('Đăng nhập thành công!')
      navigate(safeRedirect, { replace: true })
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Đăng nhập thất bại.')
      setError(msg)
      if (msg.toLowerCase().includes('2fa') || msg.toLowerCase().includes('totp')) {
        setShow2fa(true)
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleSendLoginOtp = async () => {
    if (!email.trim()) {
      toast.warning('Vui lòng nhập email trước khi gửi mã OTP.')
      return
    }
    setSendingOtp(true)
    try {
      await http.post('/auth/otp', { email: email.trim(), type: 'LOGIN' })
      toast.success('Đã gửi mã OTP đăng nhập tới email của bạn.')
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể gửi mã OTP.'))
    } finally {
      setSendingOtp(false)
    }
  }

  const handleGoogleLogin = async () => {
    try {
      const response = await http.get<{ url: string }>('/auth/google-link')
      window.location.href = response.data.url
    } catch (err) {
      setError(getApiErrorMessage(err, 'Không thể khởi tạo đăng nhập Google.'))
    }
  }

  return (
    <div className='mx-auto flex max-w-md flex-col justify-center px-4 py-12'>
      <div className='space-y-6 rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8'>
        <div className='space-y-1 text-center'>
          <h1 className='text-2xl font-extrabold text-stone-900'>Đăng nhập</h1>
          <p className='text-sm text-stone-500'>
            Truy cập giỏ hàng, đơn mua và hồ sơ tài khoản của bạn.
          </p>
        </div>

        {error && (
          <div className='rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700'>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className='space-y-4'>
          <div>
            <label className='mb-1 block text-xs font-semibold text-stone-600'>Email</label>
            <div className='relative'>
              <Mail className='pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400' />
              <input
                type='email'
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder='you@example.com'
                className='h-11 w-full rounded-xl border border-stone-200 bg-stone-50 pl-9 pr-3 text-sm focus:border-orange-500 focus:bg-white focus:outline-none'
              />
            </div>
          </div>

          <div>
            <div className='mb-1 flex items-center justify-between'>
              <label className='text-xs font-semibold text-stone-600'>Mật khẩu</label>
              <Link
                to='/forgot-password'
                className='text-xs font-semibold text-orange-600 hover:underline'
              >
                Quên mật khẩu?
              </Link>
            </div>
            <div className='relative'>
              <Lock className='pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400' />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder='••••••••'
                className='h-11 w-full rounded-xl border border-stone-200 bg-stone-50 pl-9 pr-10 text-sm focus:border-orange-500 focus:bg-white focus:outline-none'
              />
              <button
                type='button'
                onClick={() => setShowPassword((prev) => !prev)}
                className='absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700'
                aria-label='Ẩn/hiện mật khẩu'
              >
                {showPassword ? <EyeOff className='h-4 w-4' /> : <Eye className='h-4 w-4' />}
              </button>
            </div>
          </div>

          {/* Optional 2FA panel */}
          <div className='rounded-2xl border border-stone-200 bg-stone-50/70 p-3'>
            <button
              type='button'
              onClick={() => setShow2fa((prev) => !prev)}
              className='flex w-full items-center justify-between text-xs font-semibold text-stone-700'
            >
              <span className='inline-flex items-center gap-1.5'>
                <ShieldCheck className='h-4 w-4 text-orange-600' />
                Tài khoản có bật xác thực 2FA?
              </span>
              <ChevronDown
                className={`h-4 w-4 transition ${show2fa ? 'rotate-180' : ''}`}
              />
            </button>

            {show2fa && (
              <div className='mt-3 space-y-2.5 border-t border-stone-200 pt-3'>
                <div className='flex gap-2 text-xs font-semibold'>
                  <button
                    type='button'
                    onClick={() => setAuthMethod('totp')}
                    className={`flex-1 rounded-lg border py-1.5 ${
                      authMethod === 'totp'
                        ? 'border-orange-600 bg-white text-orange-700'
                        : 'border-stone-200 text-stone-600'
                    }`}
                  >
                    Mã TOTP
                  </button>
                  <button
                    type='button'
                    onClick={() => setAuthMethod('otp')}
                    className={`flex-1 rounded-lg border py-1.5 ${
                      authMethod === 'otp'
                        ? 'border-orange-600 bg-white text-orange-700'
                        : 'border-stone-200 text-stone-600'
                    }`}
                  >
                    Mã OTP Email
                  </button>
                </div>

                {authMethod === 'otp' && (
                  <button
                    type='button'
                    disabled={sendingOtp}
                    onClick={() => void handleSendLoginOtp()}
                    className='w-full rounded-lg border border-stone-200 bg-white py-1.5 text-xs font-bold text-stone-700 hover:bg-stone-100'
                  >
                    {sendingOtp ? 'Đang gửi...' : 'Gửi mã OTP đăng nhập'}
                  </button>
                )}

                <input
                  type='text'
                  maxLength={6}
                  value={twoFaCode}
                  onChange={(e) => setTwoFaCode(e.target.value)}
                  placeholder='Nhập mã 6 chữ số'
                  className='h-10 w-full rounded-xl border border-stone-200 bg-white px-3 text-sm tracking-widest focus:border-orange-500 focus:outline-none'
                />
              </div>
            )}
          </div>

          <button
            type='submit'
            disabled={submitting}
            className='w-full rounded-xl bg-orange-600 py-3 text-sm font-bold text-white shadow-sm shadow-orange-600/20 transition hover:bg-orange-700 disabled:opacity-50'
          >
            {submitting ? 'Đang đăng nhập...' : 'Đăng nhập'}
          </button>
        </form>

        <div className='relative flex items-center justify-center'>
          <span className='w-full border-t border-stone-200' />
          <span className='bg-white px-3 text-xs font-medium text-stone-400'>hoặc</span>
          <span className='w-full border-t border-stone-200' />
        </div>

        <button
          type='button'
          onClick={() => void handleGoogleLogin()}
          className='flex w-full items-center justify-center gap-2.5 rounded-xl border border-stone-200 bg-white py-2.5 text-sm font-semibold text-stone-800 transition hover:bg-stone-50'
        >
          <svg className='h-4 w-4' viewBox='0 0 24 24' aria-hidden='true'>
            <path
              fill='#4285F4'
              d='M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z'
            />
            <path
              fill='#34A853'
              d='M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z'
            />
            <path
              fill='#FBBC05'
              d='M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z'
            />
            <path
              fill='#EA4335'
              d='M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z'
            />
          </svg>
          Đăng nhập với Google
        </button>

        <p className='text-center text-xs text-stone-500'>
          Chưa có tài khoản?{' '}
          <Link to='/register' className='font-bold text-orange-600 hover:underline'>
            Đăng ký ngay
          </Link>
        </p>
      </div>
    </div>
  )
}

