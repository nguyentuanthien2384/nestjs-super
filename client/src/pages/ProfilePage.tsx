import { useEffect, useState, type FormEvent } from 'react'
import {
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Mail,
  Phone,
  Shield,
  ShieldCheck,
  ShieldOff,
  User
} from 'lucide-react'
import ImageUploadButton from '../components/ImageUploadButton'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { formatDate, getApiErrorMessage, getInitials, getValidImageUrl } from '../lib/format'
import { useI18n } from '../lib/i18n'
import http from '../lib/http'
import type { TwoFactorSetupRes } from '../types/api'

type TabKey = 'info' | 'password' | '2fa'

export default function ProfilePage() {
  const { user, isLoading, refreshProfile } = useAuth()
  const { lang, t } = useI18n()
  const toast = useToast()

  const [tab, setTab] = useState<TabKey>('info')

  // Tab 1: Info
  const [name, setName] = useState('')
  const [phoneNumber, setPhoneNumber] = useState('')
  const [avatar, setAvatar] = useState('')
  const [headerAvatarError, setHeaderAvatarError] = useState(false)
  const [avatarPreviewError, setAvatarPreviewError] = useState(false)
  const [savingProfile, setSavingProfile] = useState(false)

  // Tab 2: Change password
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
  const [showPasswords, setShowPasswords] = useState(false)
  const [savingPassword, setSavingPassword] = useState(false)

  // Tab 3: 2FA
  const [setupData, setSetupData] = useState<TwoFactorSetupRes | null>(null)
  const [settingUp2fa, setSettingUp2fa] = useState(false)
  const [disableMode, setDisableMode] = useState<'totp' | 'otp'>('totp')
  const [disableCode, setDisableCode] = useState('')
  const [sendingOtp, setSendingOtp] = useState(false)
  const [otpCooldown, setOtpCooldown] = useState(0)
  const [disabling2fa, setDisabling2fa] = useState(false)

  useEffect(() => {
    if (user) {
      setName(user.name)
      setPhoneNumber(user.phoneNumber)
      setAvatar(user.avatar ?? '')
    }
  }, [user])

  useEffect(() => {
    setAvatarPreviewError(false)
  }, [avatar])

  useEffect(() => {
    setHeaderAvatarError(false)
  }, [user?.avatar])

  useEffect(() => {
    if (otpCooldown <= 0) return
    const timer = window.setInterval(() => {
      setOtpCooldown((prev) => (prev <= 1 ? 0 : prev - 1))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [otpCooldown])

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault()
    const cleanName = name.trim()
    const cleanPhone = phoneNumber.trim()
    if (!cleanName) {
      toast.warning(t('profile.nameRequired'))
      return
    }
    if (cleanPhone.length < 9 || cleanPhone.length > 15) {
      toast.warning(t('profile.phoneInvalid'))
      return
    }
    setSavingProfile(true)
    try {
      await http.put('/profile', {
        name: cleanName,
        phoneNumber: cleanPhone,
        avatar: avatar.trim() || null
      })
      await refreshProfile()
      toast.success(t('profile.updatedSuccess'))
    } catch (err) {
      toast.error(getApiErrorMessage(err, t('profile.updateFailed'), lang))
    } finally {
      setSavingProfile(false)
    }
  }

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault()
    if (newPassword.length < 6) {
      toast.warning(t('profile.passwordMin'))
      return
    }
    if (newPassword !== confirmNewPassword) {
      toast.warning(t('profile.passwordMismatch'))
      return
    }
    setSavingPassword(true)
    try {
      await http.put('/profile/change-password', {
        password: currentPassword,
        newPassword,
        confirmNewPassword
      })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmNewPassword('')
      toast.success(t('profile.passwordChanged'))
    } catch (err) {
      toast.error(getApiErrorMessage(err, t('profile.passwordFailed'), lang))
    } finally {
      setSavingPassword(false)
    }
  }

  const handleSetup2fa = async () => {
    setSettingUp2fa(true)
    try {
      const res = await http.post<TwoFactorSetupRes>('/auth/2fa/setup', {})
      setSetupData(res.data)
      toast.success(t('profile.setup2faSuccess'))
    } catch (err) {
      toast.error(getApiErrorMessage(err, t('profile.setup2faFailed'), lang))
    } finally {
      setSettingUp2fa(false)
    }
  }

  const handleSendDisableOtp = async () => {
    if (!user?.email) return
    setSendingOtp(true)
    try {
      await http.post('/auth/otp', {
        email: user.email,
        type: 'DISABLE_2FA'
      })
      setOtpCooldown(60)
      toast.success(t('profile.otpSentEmail'))
    } catch (err) {
      toast.error(getApiErrorMessage(err, t('profile.otpSendFailed'), lang))
    } finally {
      setSendingOtp(false)
    }
  }

  const handleDisable2fa = async (e: FormEvent) => {
    e.preventDefault()
    const clean = disableCode.trim()
    if (clean.length !== 6) {
      toast.warning(t('profile.code6Digits'))
      return
    }
    setDisabling2fa(true)
    try {
      const payload = disableMode === 'totp' ? { totpCode: clean } : { code: clean }
      await http.post('/auth/2fa/disable', payload)
      setSetupData(null)
      setDisableCode('')
      toast.success(t('profile.disable2faSuccess'))
    } catch (err) {
      toast.error(getApiErrorMessage(err, t('profile.disable2faFailed'), lang))
    } finally {
      setDisabling2fa(false)
    }
  }

  const copyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value)
      toast.success(t('common.copiedLabel', { label }))
    } catch {
      toast.error(t('common.copyFailed'))
    }
  }

  if (isLoading && !user) {
    return (
      <div className="flex min-h-[45vh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-orange-600" />
      </div>
    )
  }

  if (!user) {
    return (
      <div className="rounded-3xl border border-stone-200 bg-white p-10 text-center">
        <p className="text-sm text-stone-600">{t('profile.loadError')}</p>
        <button
          type="button"
          onClick={() => void refreshProfile()}
          className="mt-3 rounded-xl bg-orange-600 px-4 py-2 text-sm font-semibold text-white"
        >
          {t('profile.reload')}
        </button>
      </div>
    )
  }

  const headerAvatar = getValidImageUrl(user.avatar)
  const previewAvatar = getValidImageUrl(avatar)
  const statusBadge =
    user.status === 'ACTIVE'
      ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20'
      : user.status === 'BLOCKED'
        ? 'bg-red-50 text-red-700 ring-1 ring-red-600/20'
        : 'bg-amber-50 text-amber-700 ring-1 ring-amber-600/20'

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Header Summary Card */}
      <section className="flex flex-col gap-5 rounded-3xl border border-stone-200/80 bg-white p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          {headerAvatar && !headerAvatarError ? (
            <img
              src={headerAvatar}
              alt={user.name}
              onError={() => setHeaderAvatarError(true)}
              className="h-16 w-16 shrink-0 rounded-2xl object-cover ring-2 ring-orange-100"
            />
          ) : (
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-500 to-orange-600 text-xl font-extrabold text-white shadow-sm">
              {getInitials(user.name)}
            </div>
          )}
          <div className="min-w-0">
            <h1 className="truncate text-xl font-extrabold text-stone-900">{user.name}</h1>
            <p className="flex items-center gap-1.5 truncate text-sm text-stone-500">
              <Mail className="h-3.5 w-3.5 shrink-0" />
              {user.email}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-2.5 py-0.5 text-xs font-bold text-orange-700 ring-1 ring-orange-600/20">
                <Shield className="h-3 w-3" />
                {user.role.name}
              </span>
              <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusBadge}`}>
                {user.status}
              </span>
              <span className="text-xs text-stone-400">
                {t('profile.permissionsCount', { count: user.role.permissions.length })}
              </span>
            </div>
          </div>
        </div>
        <div className="text-xs text-stone-400 sm:text-right">
          <p>ID: #{user.id}</p>
          <p className="mt-0.5">
            {t('profile.joinedAt', { date: formatDate(user.createdAt, false, lang) })}
          </p>
        </div>
      </section>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-stone-200/80 bg-white p-2">
        {[
          { key: 'info' as const, label: t('profile.tabInfo'), icon: User },
          { key: 'password' as const, label: t('profile.tabPassword'), icon: KeyRound },
          { key: '2fa' as const, label: t('profile.tab2fa'), icon: ShieldCheck }
        ].map((item) => {
          const Icon = item.icon
          const active = tab === item.key
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                active
                  ? 'bg-orange-600 text-white shadow-xs'
                  : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          )
        })}
      </div>

      {/* Tab Content */}
      <section className="rounded-3xl border border-stone-200/80 bg-white p-6 sm:p-8">
        {tab === 'info' && (
          <form onSubmit={(e) => void handleSaveProfile(e)} className="max-w-xl space-y-5">
            <div>
              <h2 className="text-base font-bold text-stone-900">{t('profile.editTitle')}</h2>
              <p className="mt-0.5 text-xs text-stone-500">{t('profile.editDesc')}</p>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-stone-600">Email</label>
              <input
                type="email"
                disabled
                value={user.email}
                className="h-10 w-full rounded-xl border border-stone-200 bg-stone-100 px-3.5 text-sm text-stone-500"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-stone-600">
                {t('profile.fullName')}
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 pl-9 pr-3.5 text-sm focus:border-orange-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/15"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-stone-600">
                {t('profile.phoneRange')}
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
                  className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 pl-9 pr-3.5 text-sm focus:border-orange-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/15"
                />
              </div>
              {!user.phoneNumber && (
                <p className="mt-1 text-[11px] text-amber-700">{t('profile.googlePhoneHint')}</p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-stone-600">
                {t('profile.avatarUrlLabel')}
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="url"
                  value={avatar}
                  onChange={(e) => setAvatar(e.target.value)}
                  placeholder="https://example.com/avatar.jpg"
                  className="h-10 min-w-48 flex-1 rounded-xl border border-stone-200 bg-stone-50 px-3.5 text-sm focus:border-orange-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/15"
                />
                <ImageUploadButton
                  compact
                  onUploaded={([url]) => {
                    if (url) setAvatar(url)
                  }}
                />
                {previewAvatar && !avatarPreviewError && (
                  <img
                    src={previewAvatar}
                    alt={t('profile.avatarPreviewAlt')}
                    onError={() => setAvatarPreviewError(true)}
                    className="h-10 w-10 shrink-0 rounded-xl object-cover ring-1 ring-stone-200"
                  />
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-orange-600 px-5 text-sm font-bold text-white shadow-sm transition hover:bg-orange-700 disabled:opacity-50"
            >
              {savingProfile ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              {t('common.save')}
            </button>
          </form>
        )}

        {tab === 'password' && (
          <form onSubmit={(e) => void handleChangePassword(e)} className="max-w-xl space-y-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-stone-900">{t('profile.passwordTitle')}</h2>
                <p className="mt-0.5 text-xs text-stone-500">{t('profile.passwordDesc')}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowPasswords((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-medium text-stone-500 hover:text-stone-800"
              >
                {showPasswords ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                {showPasswords ? t('common.hide') : t('common.show')}
              </button>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-stone-600">
                {t('profile.currentPassword')}
              </label>
              <input
                type={showPasswords ? 'text' : 'password'}
                required
                minLength={6}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 text-sm focus:border-orange-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/15"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-stone-600">
                {t('profile.newPassword')}
              </label>
              <input
                type={showPasswords ? 'text' : 'password'}
                required
                minLength={6}
                maxLength={100}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 text-sm focus:border-orange-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/15"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-stone-600">
                {t('profile.confirmNewPassword')}
              </label>
              <input
                type={showPasswords ? 'text' : 'password'}
                required
                minLength={6}
                maxLength={100}
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 text-sm focus:border-orange-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/15"
              />
            </div>

            <button
              type="submit"
              disabled={savingPassword}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-orange-600 px-5 text-sm font-bold text-white shadow-sm transition hover:bg-orange-700 disabled:opacity-50"
            >
              {savingPassword && <Loader2 className="h-4 w-4 animate-spin" />}
              {t('profile.updatePasswordBtn')}
            </button>
          </form>
        )}

        {tab === '2fa' && (
          <div className="space-y-8">
            {/* Setup 2FA */}
            <div className="space-y-4">
              <div>
                <h2 className="flex items-center gap-2 text-base font-bold text-stone-900">
                  <ShieldCheck className="h-5 w-5 text-emerald-600" />
                  {t('profile.setup2faTitle')}
                </h2>
                <p className="mt-1 text-sm text-stone-500">{t('profile.setup2faDesc')}</p>
              </div>

              <button
                type="button"
                disabled={settingUp2fa}
                onClick={() => void handleSetup2fa()}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-stone-900 px-5 text-sm font-bold text-white transition hover:bg-orange-600 disabled:opacity-50"
              >
                {settingUp2fa ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ShieldCheck className="h-4 w-4" />
                )}
                {t('profile.setup2faBtn')}
              </button>

              {setupData && (
                <div className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                    {t('profile.authConfigTitle')}
                  </p>
                  <div>
                    <span className="text-xs font-medium text-stone-600">
                      {t('profile.secretKeyLabel')}
                    </span>
                    <div className="mt-1 flex items-center gap-2">
                      <code className="flex-1 overflow-x-auto rounded-lg bg-white px-3 py-2 font-mono text-xs font-bold text-stone-900 ring-1 ring-emerald-200">
                        {setupData.secret}
                      </code>
                      <button
                        type="button"
                        onClick={() => void copyText(setupData.secret, 'Secret key')}
                        className="inline-flex h-9 items-center gap-1 rounded-lg bg-white px-3 text-xs font-semibold text-stone-700 ring-1 ring-stone-200 hover:bg-stone-50"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        {t('common.copy')}
                      </button>
                    </div>
                  </div>

                  <div>
                    <span className="text-xs font-medium text-stone-600">OTPAuth URI:</span>
                    <div className="mt-1 flex items-center gap-2">
                      <code className="flex-1 overflow-x-auto break-all rounded-lg bg-white px-3 py-2 font-mono text-[11px] text-stone-700 ring-1 ring-emerald-200">
                        {setupData.uri}
                      </code>
                      <button
                        type="button"
                        onClick={() => void copyText(setupData.uri, 'OTPAuth URI')}
                        className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg bg-white px-3 text-xs font-semibold text-stone-700 ring-1 ring-stone-200 hover:bg-stone-50"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        {t('common.copy')}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Disable 2FA */}
            <form
              onSubmit={(e) => void handleDisable2fa(e)}
              className="max-w-xl space-y-4 border-t border-stone-100 pt-6"
            >
              <div>
                <h2 className="flex items-center gap-2 text-base font-bold text-stone-900">
                  <ShieldOff className="h-5 w-5 text-red-600" />
                  {t('profile.disable2faTitle')}
                </h2>
                <p className="mt-1 text-xs text-stone-500">{t('profile.disable2faDesc')}</p>
              </div>

              <div className="flex flex-wrap gap-3">
                <label
                  className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-medium transition ${
                    disableMode === 'totp'
                      ? 'border-orange-500 bg-orange-50 text-orange-700'
                      : 'border-stone-200 bg-white text-stone-700'
                  }`}
                >
                  <input
                    type="radio"
                    name="disableMode"
                    checked={disableMode === 'totp'}
                    onChange={() => {
                      setDisableMode('totp')
                      setDisableCode('')
                    }}
                    className="accent-orange-600"
                  />
                  {t('profile.totpMethod')}
                </label>
                <label
                  className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-medium transition ${
                    disableMode === 'otp'
                      ? 'border-orange-500 bg-orange-50 text-orange-700'
                      : 'border-stone-200 bg-white text-stone-700'
                  }`}
                >
                  <input
                    type="radio"
                    name="disableMode"
                    checked={disableMode === 'otp'}
                    onChange={() => {
                      setDisableMode('otp')
                      setDisableCode('')
                    }}
                    className="accent-orange-600"
                  />
                  {t('profile.otpEmailMethod')}
                </label>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={disableCode}
                  onChange={(e) => setDisableCode(e.target.value.replace(/\s/g, ''))}
                  placeholder={
                    disableMode === 'totp'
                      ? t('profile.totpPlaceholder')
                      : t('profile.otpEmailPlaceholder')
                  }
                  className="h-10 flex-1 rounded-xl border border-stone-200 bg-stone-50 px-3.5 font-mono text-sm tracking-widest focus:border-orange-500 focus:bg-white focus:outline-none"
                />
                {disableMode === 'otp' && (
                  <button
                    type="button"
                    disabled={sendingOtp || otpCooldown > 0}
                    onClick={() => void handleSendDisableOtp()}
                    className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 text-xs font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-50"
                  >
                    {sendingOtp && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {otpCooldown > 0
                      ? t('profile.resendCooldown', { sec: otpCooldown })
                      : t('profile.sendOtp')}
                  </button>
                )}
              </div>

              <button
                type="submit"
                disabled={disabling2fa}
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-5 text-sm font-bold text-red-700 transition hover:bg-red-100 disabled:opacity-50"
              >
                {disabling2fa && <Loader2 className="h-4 w-4 animate-spin" />}
                {t('profile.disable2faBtn')}
              </button>
            </form>
          </div>
        )}
      </section>
    </div>
  )
}
