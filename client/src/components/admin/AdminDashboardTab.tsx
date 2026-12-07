import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router'
import {
  ArrowRight,
  FolderTree,
  Globe,
  KeyRound,
  Package,
  PackageCheck,
  RefreshCw,
  Shield,
  Tag,
  Users,
  type LucideIcon
} from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import {
  ADMIN_NAV_ITEMS,
  ADMIN_SECTION_ICONS,
  getVisibleAdminSections,
  LEGACY_TAB_TO_PATH,
  MANAGE_ORDERS_PATH,
  type AdminSectionKey
} from '../../lib/adminAccess'
import {
  formatDate,
  getInitials,
  getLocalizedProductName,
  getOrderStatusMeta,
  getValidImageUrl
} from '../../lib/format'
import http from '../../lib/http'
import { useI18n, type TranslationKey } from '../../lib/i18n'
import type {
  AdminUser,
  Brand,
  GetCategoriesRes,
  GetLanguagesRes,
  OrderSummary,
  PaginatedRes,
  Permission,
  Product,
  Role,
  UserStatus
} from '../../types/api'

interface DashboardStats {
  products: number | null
  orders: number | null
  users: number | null
  categories: number | null
  brands: number | null
  roles: number | null
  permissions: number | null
  languages: number | null
}

const INITIAL_STATS: DashboardStats = {
  products: null,
  orders: null,
  users: null,
  categories: null,
  brands: null,
  roles: null,
  permissions: null,
  languages: null
}

const USER_STATUS_BADGES: Record<UserStatus, string> = {
  ACTIVE: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20',
  INACTIVE: 'bg-amber-50 text-amber-700 ring-1 ring-amber-600/20',
  BLOCKED: 'bg-red-50 text-red-700 ring-1 ring-red-600/20'
}

interface StatCardDef {
  key: keyof DashboardStats
  path: string
  labelKey: TranslationKey
  icon: LucideIcon
  toneClass: string
}

export default function AdminDashboardTab() {
  const { user } = useAuth()
  const { lang, t } = useI18n()
  const [searchParams] = useSearchParams()

  const legacyTab = searchParams.get('tab')
  const legacyRedirectPath = legacyTab ? LEGACY_TAB_TO_PATH[legacyTab] : undefined

  const visibleSections = useMemo(() => getVisibleAdminSections(user), [user])
  const visibleSet = useMemo(() => new Set(visibleSections), [visibleSections])

  const [stats, setStats] = useState<DashboardStats>(INITIAL_STATS)
  const [recentOrders, setRecentOrders] = useState<OrderSummary[]>([])
  const [recentUsers, setRecentUsers] = useState<AdminUser[]>([])
  const [failedAvatars, setFailedAvatars] = useState<Record<number, boolean>>({})
  const [loading, setLoading] = useState(true)
  const [revision, setRevision] = useState(0)

  const isAdmin = user?.role.name === 'ADMIN'

  useEffect(() => {
    if (!user || legacyRedirectPath) return

    const controller = new AbortController()
    setLoading(true)

    const permissions = user.role.permissions
    const hasGetPermission = (path: string) =>
      isAdmin || permissions.some((p) => p.method === 'GET' && p.path === path)

    const tasks: Array<Promise<void>> = []
    const nextStats: DashboardStats = { ...INITIAL_STATS }

    if (visibleSet.has('products')) {
      if (isAdmin) {
        tasks.push(
          http
            .get<PaginatedRes<Product>>('/products', {
              params: { page: 1, limit: 1 },
              signal: controller.signal
            })
            .then((res) => {
              nextStats.products = res.data.totalItems
            })
        )
      } else if (user.role.name === 'SELLER' || hasGetPermission('/manage-product/products')) {
        tasks.push(
          http
            .get<PaginatedRes<Product>>('/manage-product/products', {
              params: { page: 1, limit: 1, createdById: user.id },
              signal: controller.signal
            })
            .then((res) => {
              nextStats.products = res.data.totalItems
            })
        )
      }
    }

    if (visibleSet.has('orders') && hasGetPermission(MANAGE_ORDERS_PATH)) {
      tasks.push(
        http
          .get<PaginatedRes<OrderSummary>>(MANAGE_ORDERS_PATH, {
            params: { page: 1, limit: 5 },
            signal: controller.signal
          })
          .then((res) => {
            nextStats.orders = res.data.totalItems
            if (!controller.signal.aborted) {
              setRecentOrders(res.data.data)
            }
          })
      )
    }

    if (visibleSet.has('users') && hasGetPermission('/users')) {
      tasks.push(
        http
          .get<PaginatedRes<AdminUser>>('/users', {
            params: { page: 1, limit: 5 },
            signal: controller.signal
          })
          .then((res) => {
            nextStats.users = res.data.totalItems
            if (!controller.signal.aborted) {
              setRecentUsers(res.data.data)
            }
          })
      )
    }

    if (visibleSet.has('categories')) {
      tasks.push(
        http
          .get<GetCategoriesRes>('/categories', {
            params: { all: true, lang: 'all' },
            signal: controller.signal
          })
          .then((res) => {
            nextStats.categories = res.data.data.length
          })
      )
    }

    if (visibleSet.has('brands')) {
      tasks.push(
        http
          .get<PaginatedRes<Brand>>('/brands', {
            params: { page: 1, limit: 1, lang: 'all' },
            signal: controller.signal
          })
          .then((res) => {
            nextStats.brands = res.data.totalItems
          })
      )
    }

    if (visibleSet.has('roles') && hasGetPermission('/roles')) {
      tasks.push(
        http
          .get<PaginatedRes<Role>>('/roles', {
            params: { page: 1, limit: 1 },
            signal: controller.signal
          })
          .then((res) => {
            nextStats.roles = res.data.totalItems
          })
      )
    }

    if (visibleSet.has('permissions') && hasGetPermission('/permissions')) {
      tasks.push(
        http
          .get<PaginatedRes<Permission>>('/permissions', {
            params: { page: 1, limit: 1 },
            signal: controller.signal
          })
          .then((res) => {
            nextStats.permissions = res.data.totalItems
          })
      )
    }

    if (visibleSet.has('languages') && hasGetPermission('/languages')) {
      tasks.push(
        http
          .get<GetLanguagesRes>('/languages', {
            signal: controller.signal
          })
          .then((res) => {
            nextStats.languages = res.data.data.length
          })
      )
    }

    Promise.allSettled(tasks).finally(() => {
      if (!controller.signal.aborted) {
        setStats(nextStats)
        setLoading(false)
      }
    })

    return () => controller.abort()
  }, [user, isAdmin, visibleSet, revision, legacyRedirectPath])

  if (legacyRedirectPath) {
    return <Navigate to={legacyRedirectPath} replace />
  }

  const statCards: StatCardDef[] = [
    {
      key: 'products',
      path: '/admin/products',
      labelKey: isAdmin ? 'admin.statProducts' : 'admin.statMyProducts',
      icon: Package,
      toneClass: 'bg-orange-50 text-orange-600 ring-orange-600/15'
    },
    {
      key: 'orders',
      path: '/admin/orders',
      labelKey: 'admin.statOrders',
      icon: PackageCheck,
      toneClass: 'bg-sky-50 text-sky-600 ring-sky-600/15'
    },
    {
      key: 'users',
      path: '/admin/users',
      labelKey: 'admin.statUsers',
      icon: Users,
      toneClass: 'bg-emerald-50 text-emerald-600 ring-emerald-600/15'
    },
    {
      key: 'categories',
      path: '/admin/categories',
      labelKey: 'admin.statCategories',
      icon: FolderTree,
      toneClass: 'bg-amber-50 text-amber-600 ring-amber-600/15'
    },
    {
      key: 'brands',
      path: '/admin/brands',
      labelKey: 'admin.statBrands',
      icon: Tag,
      toneClass: 'bg-purple-50 text-purple-600 ring-purple-600/15'
    },
    {
      key: 'roles',
      path: '/admin/roles',
      labelKey: 'admin.statRoles',
      icon: Shield,
      toneClass: 'bg-indigo-50 text-indigo-600 ring-indigo-600/15'
    },
    {
      key: 'permissions',
      path: '/admin/permissions',
      labelKey: 'admin.statPermissions',
      icon: KeyRound,
      toneClass: 'bg-rose-50 text-rose-600 ring-rose-600/15'
    },
    {
      key: 'languages',
      path: '/admin/languages',
      labelKey: 'admin.statLanguages',
      icon: Globe,
      toneClass: 'bg-teal-50 text-teal-600 ring-teal-600/15'
    }
  ]

  const visibleStatCards = statCards.filter((card) =>
    visibleSet.has(card.key as AdminSectionKey)
  )

  const quickActions = ADMIN_NAV_ITEMS.filter(
    (item) => item.key !== 'overview' && visibleSet.has(item.key)
  )

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-stone-200/80 bg-white p-6">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-extrabold tracking-tight text-stone-900 sm:text-2xl">
              {t('admin.overviewWelcome', { name: user?.name ?? '' })}
            </h1>
            {user && (
              <span className="inline-flex items-center rounded-lg bg-orange-50 px-2.5 py-0.5 text-xs font-bold text-orange-700 ring-1 ring-orange-600/20">
                {user.role.name}
              </span>
            )}
          </div>
          <p className="text-sm text-stone-500">
            {t('admin.overviewSubtitle', { role: user?.role.name ?? '' })}
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => setRevision((prev) => prev + 1)}
          className="inline-flex h-9 items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3.5 text-xs font-semibold text-stone-700 transition hover:border-orange-300 hover:bg-white hover:text-orange-600 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          {t('admin.refreshStats')}
        </button>
      </section>

      {/* KPI Grid */}
      {visibleStatCards.length > 0 && (
        <section className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {visibleStatCards.map((card) => {
            const Icon = card.icon
            const value = stats[card.key]
            return (
              <Link
                key={card.key}
                to={card.path}
                className="group flex flex-col justify-between rounded-2xl border border-stone-200/80 bg-white p-4 transition hover:border-orange-300 hover:shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`flex h-10 w-10 items-center justify-center rounded-xl ring-1 ${card.toneClass}`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <ArrowRight className="h-4 w-4 text-stone-300 transition group-hover:translate-x-0.5 group-hover:text-orange-600" />
                </div>
                <div className="mt-4">
                  {loading && value === null ? (
                    <div className="skeleton-calm h-8 w-16 rounded-lg bg-stone-200/80" />
                  ) : (
                    <p className="text-2xl font-extrabold tracking-tight text-stone-900">
                      {value !== null ? value.toLocaleString() : '—'}
                    </p>
                  )}
                  <p className="mt-0.5 text-xs font-semibold text-stone-500">{t(card.labelKey)}</p>
                </div>
              </Link>
            )
          })}
        </section>
      )}

      {/* Operational Activity Grid */}
      {(visibleSet.has('orders') || visibleSet.has('users')) && (
        <section className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          {visibleSet.has('orders') && (
            <div className="overflow-hidden rounded-3xl border border-stone-200/80 bg-white">
              <div className="flex items-center justify-between border-b border-stone-100 px-5 py-4">
                <div className="flex items-center gap-2.5">
                  <PackageCheck className="h-4.5 w-4.5 text-orange-600" />
                  <h2 className="text-sm font-bold text-stone-900">{t('admin.recentOrders')}</h2>
                </div>
                <Link
                  to="/admin/orders"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-orange-600 transition hover:text-orange-700"
                >
                  {t('admin.viewAll')}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {loading && recentOrders.length === 0 ? (
                <div className="space-y-3 p-5">
                  {[1, 2, 3].map((idx) => (
                    <div key={idx} className="skeleton-calm h-12 rounded-xl bg-stone-100" />
                  ))}
                </div>
              ) : recentOrders.length === 0 ? (
                <p className="px-5 py-10 text-center text-sm text-stone-500">
                  {t('admin.noRecentOrders')}
                </p>
              ) : (
                <ul className="divide-y divide-stone-100">
                  {recentOrders.map((order) => {
                    const meta = getOrderStatusMeta(order.status, lang)
                    const firstItem = order.items[0]
                    const itemTitle = firstItem
                      ? getLocalizedProductName(
                          firstItem.productName,
                          firstItem.productTranslations,
                          lang
                        )
                      : `#${order.id}`
                    const extraCount = Math.max(0, order.items.length - 1)
                    return (
                      <li
                        key={order.id}
                        className="flex items-center justify-between gap-3 px-5 py-3.5 transition hover:bg-stone-50/70"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-stone-900">#{order.id}</span>
                            <span className="truncate text-sm font-medium text-stone-700">
                              {itemTitle}
                            </span>
                            {extraCount > 0 && (
                              <span className="shrink-0 rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-semibold text-stone-500">
                                +{extraCount}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-stone-400">
                            {formatDate(order.createdAt, true, lang)}
                          </p>
                        </div>
                        <span
                          className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold ${meta.badgeClass}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
                          {meta.label}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          )}

          {visibleSet.has('users') && (
            <div className="overflow-hidden rounded-3xl border border-stone-200/80 bg-white">
              <div className="flex items-center justify-between border-b border-stone-100 px-5 py-4">
                <div className="flex items-center gap-2.5">
                  <Users className="h-4.5 w-4.5 text-orange-600" />
                  <h2 className="text-sm font-bold text-stone-900">{t('admin.recentUsers')}</h2>
                </div>
                <Link
                  to="/admin/users"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-orange-600 transition hover:text-orange-700"
                >
                  {t('admin.viewAll')}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {loading && recentUsers.length === 0 ? (
                <div className="space-y-3 p-5">
                  {[1, 2, 3].map((idx) => (
                    <div key={idx} className="skeleton-calm h-12 rounded-xl bg-stone-100" />
                  ))}
                </div>
              ) : recentUsers.length === 0 ? (
                <p className="px-5 py-10 text-center text-sm text-stone-500">
                  {t('admin.noRecentUsers')}
                </p>
              ) : (
                <ul className="divide-y divide-stone-100">
                  {recentUsers.map((u) => {
                    const avatarUrl = getValidImageUrl(u.avatar)
                    const avatarBad = Boolean(failedAvatars[u.id])
                    return (
                      <li
                        key={u.id}
                        className="flex items-center justify-between gap-3 px-5 py-3 transition hover:bg-stone-50/70"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          {avatarUrl && !avatarBad ? (
                            <img
                              src={avatarUrl}
                              alt={u.name}
                              onError={() =>
                                setFailedAvatars((prev) => ({ ...prev, [u.id]: true }))
                              }
                              className="h-9 w-9 shrink-0 rounded-xl object-cover"
                            />
                          ) : (
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-100 text-xs font-bold text-orange-700">
                              {getInitials(u.name || u.email)}
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-stone-900">{u.name}</p>
                            <p className="truncate text-xs text-stone-500">{u.email}</p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <span className="rounded-md bg-orange-50 px-2 py-0.5 text-[10px] font-bold text-orange-700 ring-1 ring-orange-600/15">
                            {u.role.name}
                          </span>
                          <span
                            className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                              USER_STATUS_BADGES[u.status]
                            }`}
                          >
                            {u.status}
                          </span>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          )}
        </section>
      )}

      {/* Quick Actions */}
      {quickActions.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-bold text-stone-900">{t('admin.quickActions')}</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {quickActions.map((item) => {
              const Icon = ADMIN_SECTION_ICONS[item.key]
              return (
                <Link
                  key={item.key}
                  to={item.path}
                  className="group flex items-start gap-3.5 rounded-2xl border border-stone-200/80 bg-white p-4 transition hover:border-orange-300 hover:shadow-sm"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-700 transition group-hover:bg-orange-50 group-hover:text-orange-600">
                    <Icon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-bold text-stone-900 group-hover:text-orange-600">
                        {t(item.labelKey)}
                      </p>
                      <ArrowRight className="h-4 w-4 shrink-0 text-stone-300 transition group-hover:translate-x-0.5 group-hover:text-orange-600" />
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-stone-500">{t(item.descKey)}</p>
                  </div>
                </Link>
              )
            })}
          </div>
        </section>
      )}
    </div>
  )
}
