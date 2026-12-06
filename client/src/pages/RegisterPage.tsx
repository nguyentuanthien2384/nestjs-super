import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import http from '../lib/http'
import { getApiErrorMessage } from '../lib/format'
import { useToast } from '../contexts/ToastContext'

export default function RegisterPage() {
  const toast = useToast()
  const navigate = useNavigate()

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phoneNumber, setPhoneNumber] = useState('')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const [cooldown, setCooldown] = useState(0)
  const [sendingOtp, setSendingOtp] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = window.setInterval(() => {
      setCooldown((c) => Math.max(0, c - 1))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [cooldown])

  const handleSendOtp = async () => {
    if (!email.trim()) {
      toast.warning('Vui lòng nhập email trước.')
      return
    }
    setSendingOtp(true)
    setError(null)
    try {
      await http.post('/auth/otp', { email: email.trim(), type: 'REGISTER' })
      toast.success('Đã gửi mã OTP 6 số tới email của bạn!')
      setCooldown(60)
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Không thể gửi mã OTP.')
      setError(msg)
    } finally {
      setSendingOtp(false)
    }
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (password !== confirmPassword) {
      setError('Mật khẩu và mật khẩu xác nhận phải giống nhau.')
      return
    }
    setSubmitting(true)
    try {
      await http.post('/auth/register', {
        name: name.trim(),
        email: email.trim(),
        phoneNumber: phoneNumber.trim(),
        code: code.trim(),
        password,
        confirmPassword,
      })
      toast.success('Đăng ký tài khoản thành công! Vui lòng đăng nhập.')
      navigate('/login')
    } catch (err) {
      setError(getApiErrorMessage(err, 'Đăng ký thất bại.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className='mx-auto flex max-w-md flex-col justify-center px-4 py-10'>
      <div className='space-y-5 rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8'>
        <div className='space-y-1 text-center'>
          <h1 className='text-2xl font-extrabold text-stone-900'>Đăng ký tài khoản</h1>
          <p className='text-sm text-stone-500'>
            Xác thực email qua mã OTP 6 chữ số để kích hoạt tài khoản.
          </p>
        </div>

        {error && (
          <div className='rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700'>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className='space-y-3.5'>
          <div>
            <label className='mb-1 block text-xs font-semibold text-stone-600'>Họ và tên</label>
            <input
              type='text'
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder='Nguyễn Văn A'
              className='h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 text-sm focus:border-orange-500 focus:bg-white focus:outline-none'
            />
          </div>

          <div>
            <label className='mb-1 block text-xs font-semibold text-stone-600'>Email</label>
            <div className='flex gap-2'>
              <input
                type='email'
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder='you@example.com'
                className='h-10 flex-1 rounded-xl border border-stone-200 bg-stone-50 px-3 text-sm focus:border-orange-500 focus:bg-white focus:outline-none'
              />
              <button
                type='button'
                disabled={sendingOtp || cooldown > 0}
                onClick={() => void handleSendOtp()}
                className='shrink-0 rounded-xl border border-orange-600 bg-orange-50 px-3 text-xs font-bold text-orange-700 hover:bg-orange-100 disabled:opacity-50'
              >
                {cooldown > 0 ? `${cooldown}s` : sendingOtp ? 'Đang gửi' : 'Gửi OTP'}
              </button>
            </div>
          </div>

          <div className='grid grid-cols-2 gap-3'>
            <div>
              <label className='mb-1 block text-xs font-semibold text-stone-600'>
                Mã OTP (6 số)
              </label>
              <input
                type='text'
                required
                minLength={6}
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder='123456'
                className='h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 text-sm tracking-widest focus:border-orange-500 focus:bg-white focus:outline-none'
              />
            </div>
            <div>
              <label className='mb-1 block text-xs font-semibold text-stone-600'>
                Số điện thoại
              </label>
              <input
                type='tel'
                required
                minLength={9}
                maxLength={15}
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder='0909090909'
                className='h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 text-sm focus:border-orange-500 focus:bg-white focus:outline-none'
              />
            </div>
          </div>

          <div>
            <label className='mb-1 block text-xs font-semibold text-stone-600'>Mật khẩu</label>
            <input
              type='password'
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder='Tối thiểu 6 ký tự'
              className='h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 text-sm focus:border-orange-500 focus:bg-white focus:outline-none'
            />
          </div>

          <div>
            <label className='mb-1 block text-xs font-semibold text-stone-600'>
              Nhập lại mật khẩu
            </label>
            <input
              type='password'
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder='Nhập lại mật khẩu'
              className='h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 text-sm focus:border-orange-500 focus:bg-white focus:outline-none'
            />
          </div>

          <button
            type='submit'
            disabled={submitting}
            className='w-full rounded-xl bg-orange-600 py-3 text-sm font-bold text-white shadow-sm shadow-orange-600/20 hover:bg-orange-700 disabled:opacity-50'
          >
            {submitting ? 'Đang tạo tài khoản...' : 'Đăng ký'}
          </button>
        </form>

        <p className='text-center text-xs text-stone-500'>
          Đã có tài khoản?{' '}
          <Link to='/login' className='font-bold text-orange-600 hover:underline'>
            Đăng nhập
          </Link>
        </p>
      </div>
    </div>
  )
}

