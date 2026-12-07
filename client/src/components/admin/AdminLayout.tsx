import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  Globe,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  MessageCircle,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Store,
  User,
  X
} from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import { useRealtime } from '../../contexts/RealtimeContext'
import { useToast } from '../../contexts/ToastContext'
import {
  ADMIN_NAV_ITEMS,
  ADMIN_SECTION_ICONS,
  getAdminSectionByPath,
  getVisibleAdminSections,
  type AdminNavGroupKey
} from '../../lib/adminAccess'
import { getInitials, getValidImageUrl } from '../../lib/format'
import { useI18n, type TranslationKey } from '../../lib/i18n'

const SIDEBAR_STORAGE_KEY = 'admin_sidebar_collapsed'

const GROUP_LABELS: Record<AdminNavGroupKey, TranslationKey> = {
  overview: 'admin.groupOverview',
  commerce: 'admin.groupCommerce',
  system: 'admin.groupSystem',
  tools: 'admin.groupTools'
}

const GROUP_ORDER: AdminNavGroupKey[] = ['overview', 'commerce', 'system', 'tools']

export default function AdminLayout() {
  const { user, isAuthenticated, isLoading, refreshProfile, logout } = useAuth()
  const { lang, setLang, t } = useI18n()
  const { totalUnread } = useRealtime()
  const toast = useToast()
  const location = useLocation()
  const navigate = useNavigate()

  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true'
    } catch {
      return false
    }
  })
  const [mobileOpen, setMobileOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [avatarFailed, setAvatarFailed] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  const visibleSections = useMemo(() => getVisibleAdminSections(user), [user])
  const visibleItems = useMemo(() => {
    const allowed = new Set(visibleSections)
    return ADMIN_NAV_ITEMS.filter((item) => allowed.has(item.key))
  }, [visibleSections])

  const groupedItems = useMemo(() => {
    return GROUP_ORDER.map((group) => ({
      group,
      labelKey: GROUP_LABELS[group],
      items: visibleItems.filter((item) => item.group === group)
    })).filter((entry) => entry.items.length > 0)
  }, [visibleItems])

  const activeSection = useMemo(
    () => getAdminSectionByPath(location.pathname),
    [location.pathname]
  )

  useEffect(() => {
    const adminTitle = t('admin.docTitle')
    const storeTitle = t('doc.title')
    document.title = adminTitle
    return () => {
      document.title = storeTitle
    }
  }, [t])

  useEffect(() => {
    setMobileOpen(false)
    setMenuOpen(false)
  }, [location.pathname, location.search])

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

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next))
      } catch {
        // Ignore storage errors
      }
      return next
    })
  }

  const handleLogout = async () => {
    setMenuOpen(false)
    await logout()
    toast.success(t('nav.logoutSuccess'))
    navigate('/login')
  }

  if (isLoading && !user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#F7F6F3] px-4">
        <Loader2 className="h-8 w-8 animate-spin text-orange-600" />
        <p className="text-sm font-medium text-stone-500">{t('admin.loadingPerms')}</p>
      </div>
    )
  }

  if (isAuthenticated && !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F6F3] px-4">
        <div className="w-full max-w-md rounded-3xl border border-stone-200/80 bg-white p-8 text-center shadow-sm">
          <p className="text-base font-bold text-stone-900">{t('admin.profileErrorTitle')}</p>
          <p className="mt-1.5 text-sm text-stone-500">{t('admin.profileErrorDesc')}</p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => void refreshProfile()}
              className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-orange-700"
            >
              <RefreshCw className="h-4 w-4" />
              {t('common.retry')}
            </button>
            <Link
              to="/"
              className="inline-flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-sm font-semibold text-stone-700 transition hover:bg-stone-50"
            >
              <ArrowLeft className="h-4 w-4" />
              {t('admin.backToStore')}
            </Link>
          </div>
        </div>
      </div>
    )
  }

  if (visibleSections.length === 0) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F6F3] px-4">
        <div className="w-full max-w-md rounded-3xl border border-stone-200/80 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-600">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-xl font-extrabold text-stone-900">{t('admin.noAccessTitle')}</h1>
          <p className="mt-1.5 text-sm text-stone-500">{t('admin.noAccessDesc')}</p>
          <Link
            to="/"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-orange-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-orange-700"
          >
            <ArrowLeft className="h-4 w-4" />
            {t('admin.backToStore')}
          </Link>
        </div>
      </div>
    )
  }

  const isAdminRole = user?.role.name === 'ADMIN'
  const portalName = isAdminRole ? t('admin.portalName') : t('admin.sellerPortalName')
  const validAvatar = getValidImageUrl(user?.avatar)
  const ActiveSectionIcon = activeSection ? ADMIN_SECTION_ICONS[activeSection.key] : LayoutDashboard

  const renderSidebarContent = (isMobileDrawer: boolean) => {
    const isCompact = !isMobileDrawer && collapsed
    return (
      <div className="flex h-full flex-col">
        {/* Brand Block */}
        <div
          className={`flex h-16 shrink-0 items-center border-b border-stone-800/80 ${
            isCompact ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          <Link
            to="/admin"
            title="Nopiko Admin"
            className="flex min-w-0 items-center gap-2.5"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 text-white shadow-sm shadow-orange-600/30">
              {isAdminRole ? (
                <ShieldCheck className="h-5 w-5" strokeWidth={2.2} />
              ) : (
                <Store className="h-5 w-5" strokeWidth={2.2} />
              )}
            </div>
            {!isCompact && (
              <div className="min-w-0 leading-tight">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-sm font-extrabold tracking-tight text-white">
                    Nopiko
                  </span>
                  <span className="rounded bg-orange-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-orange-400 ring-1 ring-orange-500/30">
                    {user?.role.name}
                  </span>
                </div>
                <span className="mt-0.5 block truncate text-[11px] font-medium text-stone-400">
                  {portalName}
                </span>
              </div>
            )}
          </Link>

          {isMobileDrawer && (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label={t('admin.closeSidebar')}
              className="rounded-lg p-1.5 text-stone-400 transition hover:bg-stone-800 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Navigation Groups */}
        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          {groupedItems.map(({ group, labelKey, items }) => (
            <div key={group} className="space-y-1">
              {!isCompact ? (
                <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-stone-500">
                  {t(labelKey)}
                </p>
              ) : (
                <div className="mx-auto my-1 h-px w-6 bg-stone-800" />
              )}

              {items.map((item) => {
                const Icon = ADMIN_SECTION_ICONS[item.key]
                return (
                  <NavLink
                    key={item.key}
                    to={item.path}
                    end={item.key === 'overview'}
                    title={isCompact ? t(item.labelKey) : undefined}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                        isCompact ? 'justify-center px-2' : ''
                      } ${
                        isActive
                          ? 'bg-orange-600 text-white shadow-sm shadow-orange-600/25'
                          : 'text-stone-400 hover:bg-stone-800/80 hover:text-stone-100'
                      }`
                    }
                  >
                    <Icon className="h-4.5 w-4.5 shrink-0" />
                    {!isCompact && <span className="truncate">{t(item.labelKey)}</span>}
                  </NavLink>
                )
              })}

              {group === 'tools' && (
                <Link
                  to="/chat"
                  title={isCompact ? t('nav.chat') : undefined}
                  className={`flex items-center rounded-xl px-3 py-2.5 text-sm font-semibold text-stone-400 transition hover:bg-stone-800/80 hover:text-stone-100 ${
                    isCompact ? 'relative justify-center px-2' : 'justify-between gap-3'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <MessageCircle className="h-4.5 w-4.5 shrink-0" />
                    {!isCompact && <span className="truncate">{t('nav.chat')}</span>}
                  </span>
                  {totalUnread > 0 && (
                    <span
                      className={`flex items-center justify-center rounded-full bg-orange-500 text-[10px] font-bold text-white ${
                        isCompact ? 'absolute right-1.5 top-1.5 h-4 min-w-4 px-1' : 'h-5 min-w-5 px-1.5'
                      }`}
                    >
                      {totalUnread > 99 ? '99+' : totalUnread}
                    </span>
                  )}
                </Link>
              )}
            </div>
          ))}
        </nav>

        {/* Sidebar Footer */}
        <div className="shrink-0 space-y-2 border-t border-stone-800/80 p-3">
          <Link
            to="/"
            title={isCompact ? t('admin.backToStore') : undefined}
            className={`flex items-center rounded-xl border border-stone-800 bg-stone-900/90 px-3 py-2.5 text-xs font-semibold text-stone-200 transition hover:border-orange-500/50 hover:bg-stone-800 hover:text-white ${
              isCompact ? 'justify-center px-2' : 'justify-between gap-2'
            }`}
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <Store className="h-4 w-4 shrink-0 text-orange-400" />
              {!isCompact && <span className="truncate">{t('admin.backToStore')}</span>}
            </span>
            {!isCompact && <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-stone-400" />}
          </Link>

          {!isMobileDrawer && (
            <button
              type="button"
              onClick={toggleCollapsed}
              title={isCompact ? t('admin.expandSidebar') : t('admin.collapseSidebar')}
              className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-stone-400 transition hover:bg-stone-800/80 hover:text-stone-200 ${
                isCompact ? 'justify-center px-2' : ''
              }`}
            >
              {isCompact ? (
                <PanelLeftOpen className="h-4 w-4 shrink-0" />
              ) : (
                <>
                  <PanelLeftClose className="h-4 w-4 shrink-0" />
                  <span className="truncate">{t('admin.collapseSidebar')}</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen bg-[#F7F6F3] text-[#1C1917]">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden shrink-0 border-r border-stone-800/80 bg-stone-950 text-stone-300 transition-[width] duration-200 lg:sticky lg:top-0 lg:block lg:h-screen ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            onClick={() => setMobileOpen(false)}
            className="animate-backdrop fixed inset-0 bg-stone-950/60 backdrop-blur-[2px]"
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-stone-800 bg-stone-950 text-stone-300 shadow-2xl">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Right Shell */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky Admin Topbar */}
        <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-white/95 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label={t('admin.openSidebar')}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-700 transition hover:border-orange-300 hover:bg-orange-50/60 hover:text-orange-600 lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>

              <div className="flex min-w-0 items-center gap-2 text-sm">
                <Link
                  to="/admin"
                  className="hidden shrink-0 font-semibold text-stone-500 transition hover:text-stone-900 sm:inline"
                >
                  {portalName}
                </Link>
                <ChevronRight className="hidden h-4 w-4 shrink-0 text-stone-300 sm:inline" />
                <span className="inline-flex min-w-0 items-center gap-2 font-bold text-stone-900">
                  <ActiveSectionIcon className="h-4 w-4 shrink-0 text-orange-600" />
                  <span className="truncate">
                    {activeSection ? t(activeSection.labelKey) : t('admin.tabOverview')}
                  </span>
                </span>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <Link
                to="/"
                className="hidden h-9 items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs font-semibold text-stone-700 transition hover:border-orange-300 hover:bg-white hover:text-orange-600 sm:inline-flex"
              >
                <Store className="h-3.5 w-3.5 text-orange-600" />
                <span>{t('admin.backToStore')}</span>
              </Link>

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
                        to="/"
                        className="flex items-center gap-2.5 px-4 py-2 text-sm text-stone-700 transition hover:bg-stone-50 hover:text-orange-600"
                      >
                        <Store className="h-4 w-4 text-stone-400" />
                        {t('admin.backToStore')}
                      </Link>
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
            </div>
          </div>
        </header>

        {/* Main Content Canvas */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 space-y-6 px-4 py-6 sm:px-6 lg:px-8">
          {activeSection && activeSection.key !== 'overview' && (
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-200/80 pb-5">
              <div className="flex items-center gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-orange-50 text-orange-600 ring-1 ring-orange-600/15">
                  <ActiveSectionIcon className="h-5 w-5" />
                </div>
                <div>
                  <h1 className="text-xl font-extrabold tracking-tight text-stone-900 sm:text-2xl">
                    {t(activeSection.labelKey)}
                  </h1>
                  <p className="mt-0.5 text-sm text-stone-500">{t(activeSection.descKey)}</p>
                </div>
              </div>

              {user && (
                <span className="inline-flex items-center rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-600">
                  {user.role.name}
                </span>
              )}
            </div>
          )}

          <Outlet />
        </main>
      </div>
    </div>
  )
}
