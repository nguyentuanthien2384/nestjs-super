import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router'
import {
  ChevronDown,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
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
import { useToast } from '../contexts/ToastContext'
import { getInitials, getValidImageUrl } from '../lib/format'

export default function Layout() {
  const { user, isAuthenticated, lang, setLang, logout } = useAuth()
  const { totalQuantity } = useCart()
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()

  const [query, setQuery] = useState(() => (location.pathname === '/' ? searchParams.get('name') ?? '' : ''))
  const [menuOpen, setMenuOpen] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [avatarFailed, setAvatarFailed] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (location.pathname === '/') {
      setQuery(searchParams.get('name') ?? '')
    }
  }, [location.pathname, searchParams])

  useEffect(() => {
    setMenuOpen(false)
    setMobileOpen(false)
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

  const handleSearch = (e: FormEvent) => {
    e.preventDefault()
    const trimmed = query.trim()
    const next = new URLSearchParams()
    if (trimmed) next.set('name', trimmed)
    navigate(trimmed ? `/?${next.toString()}` : '/')
  }

  const handleLogout = async () => {
    setMenuOpen(false)
    await logout()
    toast.success('Đã đăng xuất thành công.')
    navigate('/')
  }

  const validAvatar = getValidImageUrl(user?.avatar)

  const canManage = Boolean(
    user &&
      (user.role.name === 'ADMIN' ||
        user.role.name === 'SELLER' ||
        user.role.permissions.some((p) =>
          ['/manage-product', '/brands', '/categories', '/users', '/roles', '/permissions', '/languages'].some((prefix) =>
            p.path.startsWith(prefix)
          )
        ))
  )

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `rounded-lg px-3 py-1.5 text-sm font-medium transition ${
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
                Duoc <span className="text-orange-600">Ecom</span>
              </span>
              <span className="hidden text-[10px] font-medium uppercase tracking-wider text-stone-400 sm:block">
                Mua sắm trực tuyến
              </span>
            </div>
          </Link>

          {/* Search bar (desktop / tablet) */}
          <form onSubmit={handleSearch} className="hidden flex-1 max-w-xl md:flex">
            <div className="relative flex w-full items-center">
              <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-stone-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm giày Nike, Bitis, thời trang, phụ kiện…"
                className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50/80 pl-10 pr-22 text-sm text-stone-900 placeholder:text-stone-400 transition focus:border-orange-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/15"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('')
                    if (location.pathname === '/' && searchParams.has('name')) {
                      const next = new URLSearchParams(searchParams)
                      next.delete('name')
                      next.delete('page')
                      navigate(next.toString() ? `/?${next.toString()}` : '/')
                    }
                  }}
                  aria-label="Xóa từ khóa"
                  className="absolute right-16 rounded-md p-1 text-stone-400 hover:text-stone-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="submit"
                className="absolute right-1.5 h-7.5 rounded-lg bg-orange-600 px-3 text-xs font-semibold text-white transition hover:bg-orange-700"
              >
                Tìm
              </button>
            </div>
          </form>

          {/* Desktop nav links */}
          <nav className="hidden items-center gap-1 lg:flex">
            <NavLink to="/" end className={navLinkClass}>
              Trang chủ
            </NavLink>
            <NavLink to="/orders" className={navLinkClass}>
              Đơn hàng
            </NavLink>
            {canManage && (
              <NavLink to="/admin" className={navLinkClass}>
                Quản trị
              </NavLink>
            )}
          </nav>

          {/* Right controls */}
          <div className="ml-auto flex items-center gap-2">
            {/* Language Toggle */}
            <button
              type="button"
              onClick={() => setLang(lang === 'vi' ? 'en' : 'vi')}
              title="Chuyển ngôn ngữ API (Accept-Language)"
              className="inline-flex h-9 items-center gap-1 rounded-xl border border-stone-200 bg-stone-50 px-2.5 text-xs font-semibold text-stone-700 transition hover:border-stone-300 hover:bg-white"
            >
              <Globe className="h-3.5 w-3.5 text-stone-500" />
              <span>{lang.toUpperCase()}</span>
            </button>

            {/* Cart link */}
            <Link
              to="/cart"
              aria-label="Giỏ hàng"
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
                    {user?.name ?? 'Tài khoản'}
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
                        Tài khoản &amp; 2FA
                      </Link>
                      <Link
                        to="/orders"
                        className="flex items-center gap-2.5 px-4 py-2 text-sm text-stone-700 transition hover:bg-stone-50 hover:text-orange-600"
                      >
                        <PackageCheck className="h-4 w-4 text-stone-400" />
                        Đơn mua của tôi
                      </Link>
                      {canManage && (
                        <>
                          <Link
                            to="/admin"
                            className="flex items-center gap-2.5 px-4 py-2 text-sm text-stone-700 transition hover:bg-stone-50 hover:text-orange-600"
                          >
                            <LayoutDashboard className="h-4 w-4 text-stone-400" />
                            Quản trị hệ thống
                          </Link>
                          <Link
                            to="/upload"
                            className="flex items-center gap-2.5 px-4 py-2 text-sm text-stone-700 transition hover:bg-stone-50 hover:text-orange-600"
                          >
                            <Upload className="h-4 w-4 text-stone-400" />
                            Thư viện tải ảnh
                          </Link>
                        </>
                      )}
                    </div>
                    <div className="border-t border-stone-100 pt-1">
                      <button
                        type="button"
                        onClick={() => void handleLogout()}
                        className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm font-medium text-red-600 transition hover:bg-red-50"
                      >
                        <LogOut className="h-4 w-4" />
                        Đăng xuất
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
                  Đăng nhập
                </Link>
                <Link
                  to="/register"
                  className="inline-flex h-9 items-center rounded-xl bg-orange-600 px-3.5 text-sm font-semibold text-white shadow-sm shadow-orange-600/20 transition hover:bg-orange-700"
                >
                  Đăng ký
                </Link>
              </div>
            )}

            {/* Mobile menu toggle */}
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="Mở menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-700 lg:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile dropdown drawer */}
        {mobileOpen && (
          <div className="border-t border-stone-100 bg-white px-4 pb-4 pt-3 lg:hidden">
            <form onSubmit={handleSearch} className="mb-3 flex gap-2 md:hidden">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Tìm kiếm sản phẩm…"
                  className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 pl-9 pr-3 text-sm focus:border-orange-500 focus:bg-white focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="h-10 rounded-xl bg-orange-600 px-4 text-sm font-semibold text-white"
              >
                Tìm
              </button>
            </form>
            <nav className="flex flex-col gap-1">
              <NavLink to="/" end className={navLinkClass}>
                Trang chủ
              </NavLink>
              <NavLink to="/cart" className={navLinkClass}>
                Giỏ hàng {totalQuantity > 0 ? `(${totalQuantity})` : ''}
              </NavLink>
              <NavLink to="/orders" className={navLinkClass}>
                Đơn hàng
              </NavLink>
              {canManage && (
                <>
                  <NavLink to="/admin" className={navLinkClass}>
                    Quản trị
                  </NavLink>
                  <NavLink to="/upload" className={navLinkClass}>
                    Tải ảnh
                  </NavLink>
                </>
              )}
              {!isAuthenticated && (
                <div className="mt-2 flex gap-2 border-t border-stone-100 pt-3 sm:hidden">
                  <Link
                    to="/login"
                    className="flex-1 rounded-xl border border-stone-200 py-2 text-center text-sm font-semibold text-stone-700"
                  >
                    Đăng nhập
                  </Link>
                  <Link
                    to="/register"
                    className="flex-1 rounded-xl bg-orange-600 py-2 text-center text-sm font-semibold text-white"
                  >
                    Đăng ký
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
              <p className="text-sm font-bold text-stone-900">Duoc Ecom</p>
              <p className="text-xs text-stone-500">
                Nền tảng mua sắm trực tuyến đa cửa hàng, giao hàng toàn quốc.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-stone-500">
            <Link to="/" className="transition hover:text-orange-600">
              Sản phẩm
            </Link>
            <Link to="/cart" className="transition hover:text-orange-600">
              Giỏ hàng
            </Link>
            <Link to="/orders" className="transition hover:text-orange-600">
              Đơn hàng
            </Link>
            <Link to="/profile" className="transition hover:text-orange-600">
              Tài khoản
            </Link>
            {canManage && (
              <Link to="/admin" className="font-semibold text-orange-600 transition hover:text-orange-700">
                Quản trị
              </Link>
            )}
          </div>
        </div>
      </footer>
    </div>
  )
}

