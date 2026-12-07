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
  PackageCheck,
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
import OrdersAdminTab from '../components/admin/OrdersAdminTab'
import PermissionsAdminTab from '../components/admin/PermissionsAdminTab'
import ProductsAdminTab from '../components/admin/ProductsAdminTab'
import RolesAdminTab from '../components/admin/RolesAdminTab'
import UsersAdminTab from '../components/admin/UsersAdminTab'
import { useAuth } from '../contexts/AuthContext'
import { useI18n, type TranslationKey } from '../lib/i18n'
import { getOrderManagementAccess, MANAGE_ORDERS_PATH } from '../lib/orderManagement'

type AdminTabKey =
  | 'products'
  | 'orders'
  | 'brands'
  | 'categories'
  | 'users'
  | 'roles'
  | 'permissions'
  | 'languages'

interface TabDef {
  key: AdminTabKey
  labelKey: TranslationKey
  pathPrefix: string
  icon: typeof Package
}

const ALL_TABS: TabDef[] = [
  { key: 'products', labelKey: 'admin.tabProducts', pathPrefix: '/manage-product', icon: Package },
  { key: 'orders', labelKey: 'admin.tabOrders', pathPrefix: MANAGE_ORDERS_PATH, icon: PackageCheck },
  { key: 'brands', labelKey: 'admin.tabBrands', pathPrefix: '/brands', icon: Tag },
  { key: 'categories', labelKey: 'admin.tabCategories', pathPrefix: '/categories', icon: FolderTree },
  { key: 'users', labelKey: 'admin.tabUsers', pathPrefix: '/users', icon: Users },
  { key: 'roles', labelKey: 'admin.tabRoles', pathPrefix: '/roles', icon: Shield },
  { key: 'permissions', labelKey: 'admin.tabPermissions', pathPrefix: '/permissions', icon: KeyRound },
  { key: 'languages', labelKey: 'admin.tabLanguages', pathPrefix: '/languages', icon: Globe }
]

export default function AdminPage() {
  const { user, isAuthenticated, isLoading, refreshProfile } = useAuth()
  const { t } = useI18n()
  const [searchParams, setSearchParams] = useSearchParams()
  const orderAccess = getOrderManagementAccess(user?.role.permissions ?? [])

  const visibleTabs = useMemo(() => {
    if (!user) return []
    return ALL_TABS.filter((tab) => {
      if (tab.key === 'orders') return orderAccess.list
      if (user.role.name === 'ADMIN') return true
      if (tab.key === 'products') {
        return (
          user.role.name === 'SELLER' ||
          user.role.permissions.some(
            (p) => p.path.startsWith('/manage-product') || p.path.startsWith('/product-translations')
          )
        )
      }
      if (tab.key === 'brands') {
        return user.role.permissions.some(
          (p) => p.path.startsWith('/brands') || p.path.startsWith('/brand-translations')
        )
      }
      if (tab.key === 'categories') {
        return user.role.permissions.some(
          (p) => p.path.startsWith('/categories') || p.path.startsWith('/category-translations')
        )
      }
      return user.role.permissions.some((p) => p.path.startsWith(tab.pathPrefix))
    })
  }, [user, orderAccess.list])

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
        <p className="text-sm text-stone-500">{t('admin.loadingPerms')}</p>
      </div>
    )
  }

  if (isAuthenticated && !user) {
    return (
      <div className="flex min-h-[55vh] flex-col items-center justify-center rounded-3xl border border-stone-200/80 bg-white px-6 py-16 text-center">
        <p className="text-base font-bold text-stone-900">{t('admin.profileErrorTitle')}</p>
        <p className="mt-1 text-sm text-stone-500">{t('admin.profileErrorDesc')}</p>
        <button
          type="button"
          onClick={() => void refreshProfile()}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-orange-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-orange-700"
        >
          <RefreshCw className="h-4 w-4" />
          {t('common.retry')}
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
        <h1 className="mt-4 text-xl font-extrabold text-stone-900">{t('admin.noAccessTitle')}</h1>
        <p className="mt-1 max-w-md text-sm text-stone-500">{t('admin.noAccessDesc')}</p>
        <Link
          to="/"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-orange-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-orange-700"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('common.backHome')}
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
            {t('admin.title')}
          </h1>
          <p className="mt-0.5 text-sm text-stone-500">
            {t('admin.subtitle', { role: user?.role.name ?? '' })}
          </p>
        </div>

        <Link
          to="/upload"
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 text-xs font-semibold text-stone-700 transition hover:border-orange-300 hover:text-orange-600"
        >
          <Upload className="h-3.5 w-3.5" />
          {t('nav.uploadLibrary')}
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
                {t(tab.labelKey)}
              </button>
            )
          })}
        </div>
      </div>

      {/* Tab Content */}
      <div>
        {activeTab === 'products' && <ProductsAdminTab />}
        {activeTab === 'orders' && user && (
          <OrdersAdminTab key={user.id} canViewDetail={orderAccess.detail} canUpdate={orderAccess.update} />
        )}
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
