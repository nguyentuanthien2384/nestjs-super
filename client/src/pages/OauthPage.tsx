import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { AlertCircle } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'

export default function OauthPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const { setTokens } = useAuth()
  const toast = useToast()
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const searchParams = new URLSearchParams(location.search)
    const accessToken = searchParams.get('accessToken')
    const refreshToken = searchParams.get('refreshToken')

    if (accessToken && refreshToken) {
      void setTokens(accessToken, refreshToken).then(() => {
        toast.success('Đăng nhập Google thành công!')
        navigate('/', { replace: true })
      })
    } else {
      const errorMessage = searchParams.get('errorMessage')
      setError(errorMessage || 'Đăng nhập Google không thành công, vui lòng thử lại.')
    }
  }, [location.search, navigate, setTokens, toast])

  if (error) {
    return (
      <div className='mx-auto max-w-md px-4 py-16'>
        <div className='space-y-4 rounded-3xl border border-rose-200 bg-white p-8 text-center shadow-xs'>
          <div className='mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 text-rose-600'>
            <AlertCircle className='h-6 w-6' />
          </div>
          <h1 className='text-lg font-extrabold text-stone-900'>Lỗi xác thực Google</h1>
          <p className='text-sm text-stone-600'>{error}</p>
          <Link
            to='/login'
            className='inline-flex rounded-xl bg-orange-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-orange-700'
          >
            Quay lại đăng nhập
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className='mx-auto flex max-w-md items-center justify-center px-4 py-24'>
      <div className='flex items-center gap-3 rounded-2xl border border-stone-200 bg-white px-5 py-3.5 text-sm font-medium text-stone-700 shadow-xs'>
        <span className='h-4 w-4 animate-spin rounded-full border-2 border-orange-600 border-t-transparent' />
        Đang hoàn tất đăng nhập Google...
      </div>
    </div>
  )
}

