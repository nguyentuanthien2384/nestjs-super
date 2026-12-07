import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router'
import {
  ChevronDown,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  PackageCheck,
  Search,
  ShoppingBag,
  ShoppingCart,
  Upload,
  User,
  X
} from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useCart } from '../contexts/CartContext'
import { useRealtime } from '../contexts/RealtimeContext'
import { useToast } from '../contexts/ToastContext'
import { canAccessAdmin } from '../lib/adminAccess'
import { getInitials, getValidImageUrl } from '../lib/format'
import { useI18n } from '../lib/i18n'
import SearchModal from './SearchModal'

export default function Layout() {
  const { user, isAuthenticated, logout } = useAuth()
  const { lang, setLang, t } = useI18n()
  const { totalQuantity } = useCart()
  const { totalUnread } = useRealtime()
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()

  const [searchOpen, setSearchOpen] = useState(false)
  const closeSearch = useCallback(() => setSearchOpen(false), [])
  const [menuOpen, setMenuOpen] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [avatarFailed, setAvatarFailed] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  const activeQuery = location.pathname === '/' ? (searchParams.get('name') ?? '') : ''
  const isAppleDevice =
    typeof navigator !== 'undefined' && /mac|iphone|ipad|ipod/i.test(navigator.platform || navigator.userAgent)
  const shortcutLabel = isAppleDevice ? '⌘K' : 'Ctrl K'

  useEffect(() => {
    setMenuOpen(false)
    setMobileOpen(false)
    setSearchOpen(false)
  }, [location.pathname, location.search])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing) return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen((prev) => !prev)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  useEffect(() => {
    setAvatarFailed(false)
  }, [user?.avatar])

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [])

  const handleLogout = async () => {
    setMenuOpen(false)
    await logout()
    toast.success(t('nav.logoutSuccess'))
    navigate('/')
  }

  const validAvatar = getValidImageUrl(user?.avatar)

  const canManage = canAccessAdmin(user)

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
      isActive ? 'bg-orange-50 text-orange-700' : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
    }`

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F6F3] text-[#1C1917]">
      {/* Sticky Header */}
      <header className="sticky top-0 z-40 border-b border-stone-200/90 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:gap-5 sm:px-6 lg:px-8">
          {/* Brand Logo */}
          <Link to="/" className="group flex shrink-0 items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 text-white shadow-sm shadow-orange-600/25 transition group-hover:scale-105">
              <ShoppingBag className="h-5 w-5" strokeWidth={2.2} />
            </div>
            <div className="leading-tight">
              <span className="block text-base font-extrabold tracking-tight text-stone-900">
                Nopiko <span className="text-orange-600">Ecom</span>
              </span>
              <span className="hidden text-[10px] font-medium uppercase tracking-wider text-stone-400 sm:block">
                {t('brand.tagline')}
              </span>
            </div>
          </Link>

          {/* Search bar trigger (desktop / tablet) */}
          <div className="relative hidden flex-1 max-w-xl items-center md:flex">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label={t('search.openTriggerAria')}
              className={`flex h-10 w-full items-center rounded-xl border border-stone-200 bg-stone-50/80 pl-10 text-left text-sm transition hover:border-orange-300 hover:bg-white focus:outline-none focus-visible:border-orange-500 focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-orange-500/15 ${
                activeQuery ? 'pr-32' : 'pr-36'
              }`}
            >
              <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-stone-400" />
              <span className={`truncate ${activeQuery ? 'font-medium text-stone-900' : 'text-stone-400'}`}>
                {activeQuery || t('nav.searchPlaceholder')}
              </span>
            </button>
            <div className="absolute right-1.5 flex items-center gap-1.5">
              {activeQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    const next = new URLSearchParams(searchParams)
                    next.delete('name')
                    next.delete('page')
                    navigate(next.toString() ? `/?${next.toString()}` : '/')
                  }}
                  aria-label={t('nav.clearSearch')}
                  className="rounded-md p-1 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : (
                <kbd className="pointer-events-none hidden rounded-md border border-stone-200 bg-white px-1.5 py-0.5 font-sans text-[11px] font-medium text-stone-400 shadow-[0_1px_0_rgba(0,0,0,0.03)] lg:inline-flex">
                  {shortcutLabel}
                </kbd>
              )}
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="h-7.5 rounded-lg bg-orange-600 px-3 text-xs font-semibold text-white transition hover:bg-orange-700"
              >
                {t('nav.searchBtn')}
              </button>
            </div>
          </div>

          {/* Desktop nav links */}
          <nav className="hidden items-center gap-1 lg:flex">
            <NavLink to="/" end className={navLinkClass}>
              {t('nav.home')}
            </NavLink>
            <NavLink to="/orders" className={navLinkClass}>
              {t('nav.orders')}
            </NavLink>
            {canManage && (
              <NavLink
                to="/admin"
                className={({ isActive }) =>
                  `inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border px-3 py-1.5 text-sm font-semibold transition ${
                    isActive
                      ? 'border-orange-300 bg-orange-100 text-orange-800'
                      : 'border-orange-200 bg-orange-50/80 text-orange-700 hover:bg-orange-100'
                  }`
                }
              >
                <LayoutDashboard className="h-3.5 w-3.5" />
                {t('nav.admin')}
              </NavLink>
            )}
          </nav>

          {/* Right controls */}
          <div className="ml-auto flex items-center gap-2">
            {/* Mobile Search Trigger */}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label={t('search.openTriggerAria')}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-700 transition hover:border-orange-300 hover:bg-orange-50/60 hover:text-orange-600 md:hidden"
            >
              <Search className="h-4.5 w-4.5" />
            </button>

            {/* Language Toggle */}
            <button
              type="button"
              onClick={() => setLang(lang === 'vi' ? 'en' : 'vi')}
              title={t('nav.langTooltip')}
              aria-label={t('nav.langTooltip')}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-2.5 text-xs font-semibold text-stone-700 transition hover:border-orange-300 hover:bg-white"
            >
              <Globe className="h-3.5 w-3.5 text-orange-600" />
              <span className={lang === 'vi' ? 'font-extrabold text-orange-600' : 'text-stone-400'}>
                VI
              </span>
              <span className="text-stone-300">/</span>
              <span className={lang === 'en' ? 'font-extrabold text-orange-600' : 'text-stone-400'}>
                EN
              </span>
            </button>

            {/* Chat link */}
            {isAuthenticated && (
              <Link
                to="/chat"
                aria-label={t('nav.chat')}
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-700 transition hover:border-orange-300 hover:bg-orange-50/60 hover:text-orange-600"
              >
                <MessageCircle className="h-4.5 w-4.5" />
                {totalUnread > 0 && (
                  <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-orange-600 px-1 text-[10px] font-bold text-white ring-2 ring-white">
                    {totalUnread > 99 ? '99+' : totalUnread}
                  </span>
                )}
              </Link>
            )}

            {/* Cart link */}
            <Link
              to="/cart"
              aria-label={t('nav.cart')}
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-700 transition hover:border-orange-300 hover:bg-orange-50/60 hover:text-orange-600"
            >
              <ShoppingCart className="h-4.5 w-4.5" />
              {totalQuantity > 0 && (
                <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-orange-600 px-1 text-[10px] font-bold text-white ring-2 ring-white">
                  {totalQuantity > 99 ? '99+' : totalQuantity}
                </span>
              )}
            </Link>

            {/* Auth section */}
            {isAuthenticated ? (
              <div ref={dropdownRef} className="relative">
                <button
                  type="button"
                  onClick={() => setMenuOpen((prev) => !prev)}
                  className="inline-flex h-9 items-center gap-2 rounded-xl border border-stone-200 bg-white pl-1.5 pr-2.5 text-sm font-medium text-stone-800 transition hover:border-stone-300 hover:bg-stone-50"
                >
                  {validAvatar && !avatarFailed ? (
                    <img
                      src={validAvatar}
                      alt={user?.name ?? 'Avatar'}
                      onError={() => setAvatarFailed(true)}
                      className="h-6.5 w-6.5 rounded-lg object-cover"
                    />
                  ) : (
                    <span className="flex h-6.5 w-6.5 items-center justify-center rounded-lg bg-orange-100 text-[11px] font-bold text-orange-700">
                      {getInitials(user?.name ?? user?.email)}
                    </span>
                  )}
                  <span className="hidden max-w-28 truncate sm:inline">
                    {user?.name ?? t('common.account')}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-stone-400" />
                </button>

                {menuOpen && (
                  <div className="absolute right-0 mt-2 w-60 overflow-hidden rounded-2xl border border-stone-200 bg-white py-1.5 shadow-xl shadow-stone-900/10">
                    {user && (
                      <div className="border-b border-stone-100 px-4 py-2.5">
                        <p className="truncate text-sm font-semibold text-stone-900">{user.name}</p>
                        <p className="truncate text-xs text-stone-500">{user.email}</p>
                        <span className="mt-1.5 inline-flex items-center rounded-md bg-orange-50 px-2 py-0.5 text-[10px] font-semibold text-orange-700 ring-1 ring-orange-600/15">
                          {user.role.name}
                        </span>
                      </div>
                    )}
                    <div className="py-1">
                      <Link
                        to="/profile"
                        className="flex items-center gap-2.5 px-4 py-2 text-sm text-stone-700 transition hover:bg-stone-50 hover:text-orange-600"
                      >
                        <User className="h-4 w-4 text-stone-400" />
                        {t('nav.profile2fa')}
                      </Link>
                      <Link
                        to="/orders"
                        className="flex items-center gap-2.5 px-4 py-2 text-sm text-stone-700 transition hover:bg-stone-50 hover:text-orange-600"
                      >
                        <PackageCheck className="h-4 w-4 text-stone-400" />
                        {t('nav.myOrders')}
                      </Link>
                      <Link
                        to="/chat"
                        className="flex items-center justify-between px-4 py-2 text-sm text-stone-700 transition hover:bg-stone-50 hover:text-orange-600"
                      >
                        <span className="flex items-center gap-2.5">
                          <MessageCircle className="h-4 w-4 text-stone-400" />
                          {t('nav.chat')}
                        </span>
                        {totalUnread > 0 && (
                          <span className="rounded-full bg-orange-100 px-1.5 py-0.5 text-[10px] font-bold text-orange-700">
                            {totalUnread > 99 ? '99+' : totalUnread}
                          </span>
                        )}
                      </Link>
                      <Link
                        to="/upload"
                        className="flex items-center gap-2.5 px-4 py-2 text-sm text-stone-700 transition hover:bg-stone-50 hover:text-orange-600"
                      >
                        <Upload className="h-4 w-4 text-stone-400" />
                        {t('nav.uploadLibrary')}
                      </Link>
                      {canManage && (
                        <Link
                          to="/admin"
                          className="flex items-center gap-2.5 px-4 py-2 text-sm text-stone-700 transition hover:bg-stone-50 hover:text-orange-600"
                        >
                          <LayoutDashboard className="h-4 w-4 text-stone-400" />
                          {t('nav.adminSystem')}
                        </Link>
                      )}
                    </div>
                    <div className="border-t border-stone-100 pt-1">
                      <button
                        type="button"
                        onClick={() => void handleLogout()}
                        className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm font-medium text-red-600 transition hover:bg-red-50"
                      >
                        <LogOut className="h-4 w-4" />
                        {t('nav.logout')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="hidden items-center gap-1.5 sm:flex">
                <Link
                  to="/login"
                  className="inline-flex h-9 items-center rounded-xl border border-stone-200 bg-white px-3.5 text-sm font-semibold text-stone-700 transition hover:border-stone-300 hover:bg-stone-50"
                >
                  {t('nav.login')}
                </Link>
                <Link
                  to="/register"
                  className="inline-flex h-9 items-center rounded-xl bg-orange-600 px-3.5 text-sm font-semibold text-white shadow-sm shadow-orange-600/20 transition hover:bg-orange-700"
                >
                  {t('nav.register')}
                </Link>
              </div>
            )}

            {/* Mobile menu toggle */}
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={t('nav.openMenu')}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-700 lg:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile dropdown drawer */}
        {mobileOpen && (
          <div className="border-t border-stone-100 bg-white px-4 pb-4 pt-3 lg:hidden">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false)
                setSearchOpen(true)
              }}
              className="mb-3 flex h-10 w-full items-center gap-2.5 rounded-xl border border-stone-200 bg-stone-50 px-3 text-left text-sm transition hover:border-orange-300 hover:bg-white md:hidden"
            >
              <Search className="h-4 w-4 shrink-0 text-stone-400" />
              <span className={`truncate ${activeQuery ? 'font-medium text-stone-900' : 'text-stone-400'}`}>
                {activeQuery || t('nav.searchMobilePlaceholder')}
              </span>
            </button>
            <nav className="flex flex-col gap-1">
              <NavLink to="/" end className={navLinkClass}>
                {t('nav.home')}
              </NavLink>
              <NavLink to="/cart" className={navLinkClass}>
                {t('nav.cart')} {totalQuantity > 0 ? `(${totalQuantity})` : ''}
              </NavLink>
              <NavLink to="/orders" className={navLinkClass}>
                {t('nav.orders')}
              </NavLink>
              {isAuthenticated && (
                <>
                  <NavLink to="/chat" className={navLinkClass}>
                    {t('nav.chat')} {totalUnread > 0 ? `(${totalUnread})` : ''}
                  </NavLink>
                  <NavLink to="/upload" className={navLinkClass}>
                    {t('nav.upload')}
                  </NavLink>
                </>
              )}
              {canManage && (
                <NavLink to="/admin" className={navLinkClass}>
                  {t('nav.admin')}
                </NavLink>
              )}
              {!isAuthenticated && (
                <div className="mt-2 flex gap-2 border-t border-stone-100 pt-3 sm:hidden">
                  <Link
                    to="/login"
                    className="flex-1 rounded-xl border border-stone-200 py-2 text-center text-sm font-semibold text-stone-700"
                  >
                    {t('nav.login')}
                  </Link>
                  <Link
                    to="/register"
                    className="flex-1 rounded-xl bg-orange-600 py-2 text-center text-sm font-semibold text-white"
                  >
                    {t('nav.register')}
                  </Link>
                </div>
              )}
            </nav>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="mt-12 border-t border-stone-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 py-8 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-600 text-white">
              <ShoppingBag className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-bold text-stone-900">Nopiko Ecom</p>
              <p className="text-xs text-stone-500">{t('brand.footerDesc')}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-stone-500">
            <Link to="/" className="transition hover:text-orange-600">
              {t('common.products')}
            </Link>
            <Link to="/cart" className="transition hover:text-orange-600">
              {t('nav.cart')}
            </Link>
            <Link to="/orders" className="transition hover:text-orange-600">
              {t('nav.orders')}
            </Link>
            <Link to="/profile" className="transition hover:text-orange-600">
              {t('common.account')}
            </Link>
            {canManage && (
              <Link to="/admin" className="font-semibold text-orange-600 transition hover:text-orange-700">
                {t('nav.admin')}
              </Link>
            )}
          </div>
        </div>
      </footer>

      <SearchModal
        isOpen={searchOpen}
        initialQuery={activeQuery}
        onClose={closeSearch}
      />
    </div>
  )
}
