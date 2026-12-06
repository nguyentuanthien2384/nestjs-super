import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router'
import {
  ArrowLeft,
  FolderTree,
  Globe,
  KeyRound,
  LayoutDashboard,
  Loader2,
  Package,
  RefreshCw,
  Shield,
  ShieldAlert,
  Tag,
  Upload,
  Users
} from 'lucide-react'
import BrandsAdminTab from '../components/admin/BrandsAdminTab'
import CategoriesAdminTab from '../components/admin/CategoriesAdminTab'
import LanguagesAdminTab from '../components/admin/LanguagesAdminTab'
import PermissionsAdminTab from '../components/admin/PermissionsAdminTab'
import ProductsAdminTab from '../components/admin/ProductsAdminTab'
import RolesAdminTab from '../components/admin/RolesAdminTab'
import UsersAdminTab from '../components/admin/UsersAdminTab'
import { useAuth } from '../contexts/AuthContext'

type AdminTabKey =
  | 'products'
  | 'brands'
  | 'categories'
  | 'users'
  | 'roles'
  | 'permissions'
  | 'languages'

interface TabDef {
  key: AdminTabKey
  label: string
  pathPrefix: string
  icon: typeof Package
}

const ALL_TABS: TabDef[] = [
  { key: 'products', label: 'Sản phẩm', pathPrefix: '/manage-product', icon: Package },
  { key: 'brands', label: 'Thương hiệu', pathPrefix: '/brands', icon: Tag },
  { key: 'categories', label: 'Danh mục', pathPrefix: '/categories', icon: FolderTree },
  { key: 'users', label: 'Người dùng', pathPrefix: '/users', icon: Users },
  { key: 'roles', label: 'Vai trò', pathPrefix: '/roles', icon: Shield },
  { key: 'permissions', label: 'Phân quyền', pathPrefix: '/permissions', icon: KeyRound },
  { key: 'languages', label: 'Ngôn ngữ', pathPrefix: '/languages', icon: Globe }
]

export default function AdminPage() {
  const { user, isAuthenticated, isLoading, refreshProfile } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()

  const visibleTabs = useMemo(() => {
    if (!user) return []
    if (user.role.name === 'ADMIN') return ALL_TABS
    return ALL_TABS.filter((tab) => {
      if (tab.key === 'products' && user.role.name === 'SELLER') return true
      return user.role.permissions.some((p) => p.path.startsWith(tab.pathPrefix))
    })
  }, [user])

  const requestedTab = searchParams.get('tab') as AdminTabKey | null
  const activeTab: AdminTabKey | null = useMemo(() => {
    if (visibleTabs.length === 0) return null
    if (requestedTab && visibleTabs.some((t) => t.key === requestedTab)) {
      return requestedTab
    }
    return visibleTabs[0].key
  }, [requestedTab, visibleTabs])

  const handleSelectTab = (key: AdminTabKey) => {
    const next = new URLSearchParams(searchParams)
    next.set('tab', key)
    setSearchParams(next)
  }

  if (isLoading && !user) {
    return (
      <div className="flex min-h-[55vh] flex-col items-center justify-center gap-3 rounded-3xl border border-stone-200/80 bg-white">
        <Loader2 className="h-7 w-7 animate-spin text-orange-600" />
        <p className="text-sm text-stone-500">Đang tải thông tin quyền truy cập…</p>
      </div>
    )
  }

  if (isAuthenticated && !user) {
    return (
      <div className="flex min-h-[55vh] flex-col items-center justify-center rounded-3xl border border-stone-200/80 bg-white px-6 py-16 text-center">
        <p className="text-base font-bold text-stone-900">Không thể tải thông tin tài khoản</p>
        <p className="mt-1 text-sm text-stone-500">
          Vui lòng thử tải lại để xác minh quyền truy cập quản trị.
        </p>
        <button
          type="button"
          onClick={() => void refreshProfile()}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-orange-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-orange-700"
        >
          <RefreshCw className="h-4 w-4" />
          Thử lại
        </button>
      </div>
    )
  }

  if (!activeTab) {
    return (
      <div className="flex min-h-[55vh] flex-col items-center justify-center rounded-3xl border border-stone-200/80 bg-white px-6 py-16 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-600">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h1 className="mt-4 text-xl font-extrabold text-stone-900">
          Bạn không có quyền truy cập khu vực quản trị
        </h1>
        <p className="mt-1 max-w-md text-sm text-stone-500">
          Khu vực này chỉ dành cho tài khoản Quản trị viên (ADMIN) hoặc Người bán (SELLER).
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-orange-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-orange-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Quay về trang chủ
        </Link>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-extrabold tracking-tight text-stone-900">
            <LayoutDashboard className="h-6 w-6 text-orange-600" />
            Quản trị cửa hàng &amp; hệ thống
          </h1>
          <p className="mt-0.5 text-sm text-stone-500">
            Quản lý sản phẩm, danh mục, thương hiệu và phân quyền truy cập ({user?.role.name})
          </p>
        </div>

        <Link
          to="/upload"
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 text-xs font-semibold text-stone-700 transition hover:border-orange-300 hover:text-orange-600"
        >
          <Upload className="h-3.5 w-3.5" />
          Thư viện tải ảnh
        </Link>
      </div>

      {/* Tabs */}
      <div className="overflow-x-auto rounded-2xl border border-stone-200/80 bg-white p-2">
        <div className="flex min-w-max gap-1">
          {visibleTabs.map((tab) => {
            const Icon = tab.icon
            const isActive = activeTab === tab.key
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => handleSelectTab(tab.key)}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition sm:text-sm ${
                  isActive
                    ? 'bg-orange-600 text-white shadow-xs'
                    : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Tab Content */}
      <div>
        {activeTab === 'products' && <ProductsAdminTab />}
        {activeTab === 'brands' && <BrandsAdminTab />}
        {activeTab === 'categories' && <CategoriesAdminTab />}
        {activeTab === 'users' && <UsersAdminTab />}
        {activeTab === 'roles' && <RolesAdminTab />}
        {activeTab === 'permissions' && <PermissionsAdminTab />}
        {activeTab === 'languages' && <LanguagesAdminTab />}
      </div>
    </div>
  )
}

