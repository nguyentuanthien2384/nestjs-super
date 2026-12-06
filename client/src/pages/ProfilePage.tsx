import { useState, type FormEvent } from 'react'
import { Copy, KeyRound, Shield, ShieldAlert, ShieldCheck, UserCheck } from 'lucide-react'
import http from '../lib/http'
import { getApiErrorMessage, getValidImageUrl } from '../lib/format'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'

type ProfileTab = 'info' | 'password' | '2fa'

export default function ProfilePage() {
  const { user, refreshProfile } = useAuth()
  const toast = useToast()

  const [tab, setTab] = useState<ProfileTab>('info')

  const [name, setName] = useState(user?.name || '')
  const [phoneNumber, setPhoneNumber] = useState(user?.phoneNumber || '')
  const [avatar, setAvatar] = useState(user?.avatar || '')
  const [savingInfo, setSavingInfo] = useState(false)

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
  const [savingPwd, setSavingPwd] = useState(false)

  const [setupData, setSetupData] = useState<{ secret: string; uri: string } | null>(null)
  const [settingUp2fa, setSettingUp2fa] = useState(false)
  const [disableMode, setDisableMode] = useState<'totp' | 'otp'>('totp')
  const [disableCode, setDisableCode] = useState('')
  const [disabling2fa, setDisabling2fa] = useState(false)
  const [sendingOtp, setSendingOtp] = useState(false)

  if (!user) return null

  const validAvatar = getValidImageUrl(avatar || user.avatar)

  const handleSaveInfo = async (e: FormEvent) => {
    e.preventDefault()
    setSavingInfo(true)
    try {
      await http.put('/profile', {
        name: name.trim(),
        phoneNumber: phoneNumber.trim(),
        avatar: avatar.trim() || null,
      })
      await refreshProfile()
      toast.success('Cập nhật hồ sơ thành công!')
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể cập nhật thông tin.'))
    } finally {
      setSavingInfo(false)
    }
  }

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault()
    if (newPassword !== confirmNewPassword) {
      toast.error('Mật khẩu xác nhận không khớp.')
      return
    }
    setSavingPwd(true)
    try {
      await http.put('/profile/change-password', {
        password: currentPassword,
        newPassword,
        confirmNewPassword,
      })
      toast.success('Đổi mật khẩu thành công!')
      setCurrentPassword('')
      setNewPassword('')
      setConfirmNewPassword('')
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể đổi mật khẩu.'))
    } finally {
      setSavingPwd(false)
    }
  }

  const handleSetup2fa = async () => {
    setSettingUp2fa(true)
    try {
      const res = await http.post<{ secret: string; uri: string }>('/auth/2fa/setup', {})
      setSetupData(res.data)
      toast.success('Đã tạo khóa 2FA mới! Hãy lưu vào ứng dụng Authenticator.')
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể thiết lập 2FA.'))
    } finally {
      setSettingUp2fa(false)
    }
  }

  const handleSendDisableOtp = async () => {
    setSendingOtp(true)
    try {
      await http.post('/auth/otp', { email: user.email, type: 'DISABLE_2FA' })
      toast.success('Đã gửi mã OTP tắt 2FA tới email của bạn.')
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể gửi mã OTP.'))
    } finally {
      setSendingOtp(false)
    }
  }

  const handleDisable2fa = async (e: FormEvent) => {
    e.preventDefault()
    if (disableCode.trim().length !== 6) {
      toast.warning('Vui lòng nhập đủ 6 chữ số.')
      return
    }
    setDisabling2fa(true)
    try {
      const payload =
        disableMode === 'totp'
          ? { totpCode: disableCode.trim() }
          : { code: disableCode.trim() }
      await http.post('/auth/2fa/disable', payload)
      setSetupData(null)
      setDisableCode('')
      toast.success('Đã tắt xác thực 2FA.')
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể tắt 2FA.'))
    } finally {
      setDisabling2fa(false)
    }
  }

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text)
      toast.success(`Đã sao chép ${label}`)
    } catch {
      toast.info(text)
    }
  }

  return (
    <div className='mx-auto max-w-4xl space-y-6 px-4 py-6 sm:px-6'>
      {/* Header Card */}
      <div className='flex flex-col justify-between gap-4 rounded-3xl border border-stone-200 bg-white p-6 shadow-xs sm:flex-row sm:items-center'>
        <div className='flex items-center gap-4'>
          {validAvatar ? (
            <img
              src={validAvatar}
              alt={user.name}
              className='h-16 w-16 rounded-2xl border border-stone-200 object-cover'
            />
          ) : (
            <div className='flex h-16 w-16 items-center justify-center rounded-2xl bg-orange-100 text-2xl font-extrabold text-orange-700'>
              {user.name[0]?.toUpperCase() || 'U'}
            </div>
          )}
          <div>
            <h1 className='text-xl font-extrabold text-stone-900'>{user.name}</h1>
            <p className='text-sm text-stone-500'>{user.email}</p>
            <div className='mt-1.5 flex flex-wrap gap-2'>
              <span className='rounded-md bg-orange-50 px-2 py-0.5 text-xs font-bold text-orange-700'>
                Role: {user.role.name}
              </span>
              <span className='rounded-md bg-stone-100 px-2 py-0.5 text-xs font-semibold text-stone-600'>
                Trạng thái: {user.status}
              </span>
              <span className='rounded-md bg-stone-100 px-2 py-0.5 text-xs font-semibold text-stone-600'>
                {user.role.permissions.length} quyền API
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className='flex gap-2 border-b border-stone-200 pb-2'>
        <button
          type='button'
          onClick={() => setTab('info')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition ${
            tab === 'info'
              ? 'bg-orange-600 text-white'
              : 'bg-white text-stone-600 hover:bg-stone-100'
          }`}
        >
          <UserCheck className='h-4 w-4' />
          Thông tin cá nhân
        </button>
        <button
          type='button'
          onClick={() => setTab('password')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition ${
            tab === 'password'
              ? 'bg-orange-600 text-white'
              : 'bg-white text-stone-600 hover:bg-stone-100'
          }`}
        >
          <KeyRound className='h-4 w-4' />
          Đổi mật khẩu
        </button>
        <button
          type='button'
          onClick={() => setTab('2fa')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition ${
            tab === '2fa'
              ? 'bg-orange-600 text-white'
              : 'bg-white text-stone-600 hover:bg-stone-100'
          }`}
        >
          <Shield className='h-4 w-4' />
          Bảo mật 2FA
        </button>
      </div>

      {tab === 'info' && (
        <form
          onSubmit={handleSaveInfo}
          className='space-y-4 rounded-3xl border border-stone-200 bg-white p-6 shadow-xs'
        >
          <h2 className='text-lg font-bold text-stone-900'>Cập nhật thông tin</h2>
          <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
            <div>
              <label className='mb-1 block text-xs font-semibold text-stone-600'>Họ và tên</label>
              <input
                type='text'
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className='h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 text-sm focus:border-orange-500 focus:bg-white focus:outline-none'
              />
            </div>
            <div>
              <label className='mb-1 block text-xs font-semibold text-stone-600'>
                Số điện thoại (9–15 ký tự)
              </label>
              <input
                type='tel'
                required
                minLength={9}
                maxLength={15}
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                className='h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 text-sm focus:border-orange-500 focus:bg-white focus:outline-none'
              />
            </div>
          </div>
          <div>
            <label className='mb-1 block text-xs font-semibold text-stone-600'>
              Avatar URL (để trống nếu không dùng)
            </label>
            <input
              type='text'
              value={avatar}
              onChange={(e) => setAvatar(e.target.value)}
              placeholder='https://...'
              className='h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 text-sm focus:border-orange-500 focus:bg-white focus:outline-none'
            />
          </div>
          <button
            type='submit'
            disabled={savingInfo}
            className='rounded-xl bg-orange-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-orange-700 disabled:opacity-50'
          >
            {savingInfo ? 'Đang lưu...' : 'Lưu thay đổi'}
          </button>
        </form>
      )}

      {tab === 'password' && (
        <form
          onSubmit={handleChangePassword}
          className='space-y-4 rounded-3xl border border-stone-200 bg-white p-6 shadow-xs'
        >
          <h2 className='text-lg font-bold text-stone-900'>Đổi mật khẩu</h2>
          <div className='space-y-3 max-w-md'>
            <div>
              <label className='mb-1 block text-xs font-semibold text-stone-600'>
                Mật khẩu hiện tại
              </label>
              <input
                type='password'
                required
                minLength={6}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className='h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 text-sm focus:border-orange-500 focus:bg-white focus:outline-none'
              />
            </div>
            <div>
              <label className='mb-1 block text-xs font-semibold text-stone-600'>
                Mật khẩu mới
              </label>
              <input
                type='password'
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className='h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 text-sm focus:border-orange-500 focus:bg-white focus:outline-none'
              />
            </div>
            <div>
              <label className='mb-1 block text-xs font-semibold text-stone-600'>
                Xác nhận mật khẩu mới
              </label>
              <input
                type='password'
                required
                minLength={6}
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                className='h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 text-sm focus:border-orange-500 focus:bg-white focus:outline-none'
              />
            </div>
          </div>
          <button
            type='submit'
            disabled={savingPwd}
            className='rounded-xl bg-orange-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-orange-700 disabled:opacity-50'
          >
            {savingPwd ? 'Đang cập nhật...' : 'Cập nhật mật khẩu'}
          </button>
        </form>
      )}

      {tab === '2fa' && (
        <div className='grid grid-cols-1 gap-6 md:grid-cols-2'>
          <div className='space-y-4 rounded-3xl border border-stone-200 bg-white p-6 shadow-xs'>
            <div className='flex items-center gap-2 text-emerald-700'>
              <ShieldCheck className='h-5 w-5' />
              <h2 className='text-base font-bold text-stone-900'>Kích hoạt xác thực 2FA (TOTP)</h2>
            </div>
            <p className='text-xs leading-relaxed text-stone-500'>
              Tạo khóa bí mật để thêm vào Google Authenticator hoặc Authy. Sau khi bật, đăng nhập
              sẽ yêu cầu thêm mã 6 số.
            </p>
            <button
              type='button'
              disabled={settingUp2fa}
              onClick={() => void handleSetup2fa()}
              className='rounded-xl bg-stone-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-orange-600 disabled:opacity-50'
            >
              {settingUp2fa ? 'Đang khởi tạo...' : 'Thiết lập 2FA'}
            </button>

            {setupData && (
              <div className='space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 text-xs'>
                <div>
                  <p className='font-bold text-stone-700'>Setup Key (Secret):</p>
                  <div className='mt-1 flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5 font-mono text-stone-900 border border-emerald-200'>
                    <span className='truncate'>{setupData.secret}</span>
                    <button
                      type='button'
                      onClick={() => void copyText(setupData.secret, 'Secret')}
                      className='shrink-0 text-orange-600'
                    >
                      <Copy className='h-3.5 w-3.5' />
                    </button>
                  </div>
                </div>
                <div>
                  <p className='font-bold text-stone-700'>OTPAuth URI:</p>
                  <div className='mt-1 flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5 font-mono text-stone-700 border border-emerald-200'>
                    <span className='truncate'>{setupData.uri}</span>
                    <button
                      type='button'
                      onClick={() => void copyText(setupData.uri, 'OTPAuth URI')}
                      className='shrink-0 text-orange-600'
                    >
                      <Copy className='h-3.5 w-3.5' />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <form
            onSubmit={handleDisable2fa}
            className='space-y-4 rounded-3xl border border-stone-200 bg-white p-6 shadow-xs'
          >
            <div className='flex items-center gap-2 text-rose-600'>
              <ShieldAlert className='h-5 w-5' />
              <h2 className='text-base font-bold text-stone-900'>Tắt xác thực 2FA</h2>
            </div>

            <div className='flex gap-2 text-xs font-semibold'>
              <button
                type='button'
                onClick={() => setDisableMode('totp')}
                className={`flex-1 rounded-xl border py-2 ${
                  disableMode === 'totp'
                    ? 'border-orange-600 bg-orange-50 text-orange-700'
                    : 'border-stone-200 text-stone-600'
                }`}
              >
                Dùng mã TOTP
              </button>
              <button
                type='button'
                onClick={() => setDisableMode('otp')}
                className={`flex-1 rounded-xl border py-2 ${
                  disableMode === 'otp'
                    ? 'border-orange-600 bg-orange-50 text-orange-700'
                    : 'border-stone-200 text-stone-600'
                }`}
              >
                Dùng mã OTP Email
              </button>
            </div>

            {disableMode === 'otp' && (
              <button
                type='button'
                disabled={sendingOtp}
                onClick={() => void handleSendDisableOtp()}
                className='w-full rounded-xl border border-stone-200 bg-stone-50 py-2 text-xs font-bold text-stone-700 hover:bg-stone-100'
              >
                {sendingOtp ? 'Đang gửi OTP...' : 'Gửi mã OTP về Email'}
              </button>
            )}

            <div>
              <label className='mb-1 block text-xs font-semibold text-stone-600'>
                {disableMode === 'totp' ? 'Mã TOTP (6 chữ số)' : 'Mã OTP Email (6 chữ số)'}
              </label>
              <input
                type='text'
                maxLength={6}
                required
                value={disableCode}
                onChange={(e) => setDisableCode(e.target.value)}
                placeholder='123456'
                className='h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 text-sm tracking-widest focus:border-orange-500 focus:bg-white focus:outline-none'
              />
            </div>

            <button
              type='submit'
              disabled={disabling2fa}
              className='w-full rounded-xl bg-rose-600 py-2.5 text-sm font-bold text-white hover:bg-rose-700 disabled:opacity-50'
            >
              {disabling2fa ? 'Đang xử lý...' : 'Tắt 2FA'}
            </button>
          </form>
        </div>
      )}
    </div>
  )
}

