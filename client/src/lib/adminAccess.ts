import {
  FolderTree,
  Globe,
  Image as ImageIcon,
  KeyRound,
  LayoutDashboard,
  Package,
  PackageCheck,
  Shield,
  Tag,
  Users,
  type LucideIcon
} from 'lucide-react'
import type { TranslationKey } from './i18n'
import { getOrderManagementAccess, MANAGE_ORDERS_PATH } from './orderManagement'
import type { UserProfile } from '../types/api'

export type AdminSectionKey =
  | 'overview'
  | 'products'
  | 'orders'
  | 'brands'
  | 'categories'
  | 'users'
  | 'roles'
  | 'permissions'
  | 'languages'
  | 'media'

export const ADMIN_SECTION_ICONS: Record<AdminSectionKey, LucideIcon> = {
  overview: LayoutDashboard,
  products: Package,
  orders: PackageCheck,
  categories: FolderTree,
  brands: Tag,
  users: Users,
  roles: Shield,
  permissions: KeyRound,
  languages: Globe,
  media: ImageIcon
}

export type AdminNavGroupKey = 'overview' | 'commerce' | 'system' | 'tools'

export interface AdminNavItem {
  key: AdminSectionKey
  path: string
  labelKey: TranslationKey
  descKey: TranslationKey
  group: AdminNavGroupKey
}

export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  {
    key: 'overview',
    path: '/admin',
    labelKey: 'admin.tabOverview',
    descKey: 'admin.descOverview',
    group: 'overview'
  },
  {
    key: 'products',
    path: '/admin/products',
    labelKey: 'admin.tabProducts',
    descKey: 'admin.descProducts',
    group: 'commerce'
  },
  {
    key: 'orders',
    path: '/admin/orders',
    labelKey: 'admin.tabOrders',
    descKey: 'admin.descOrders',
    group: 'commerce'
  },
  {
    key: 'categories',
    path: '/admin/categories',
    labelKey: 'admin.tabCategories',
    descKey: 'admin.descCategories',
    group: 'commerce'
  },
  {
    key: 'brands',
    path: '/admin/brands',
    labelKey: 'admin.tabBrands',
    descKey: 'admin.descBrands',
    group: 'commerce'
  },
  {
    key: 'users',
    path: '/admin/users',
    labelKey: 'admin.tabUsers',
    descKey: 'admin.descUsers',
    group: 'system'
  },
  {
    key: 'roles',
    path: '/admin/roles',
    labelKey: 'admin.tabRoles',
    descKey: 'admin.descRoles',
    group: 'system'
  },
  {
    key: 'permissions',
    path: '/admin/permissions',
    labelKey: 'admin.tabPermissions',
    descKey: 'admin.descPermissions',
    group: 'system'
  },
  {
    key: 'languages',
    path: '/admin/languages',
    labelKey: 'admin.tabLanguages',
    descKey: 'admin.descLanguages',
    group: 'system'
  },
  {
    key: 'media',
    path: '/admin/media',
    labelKey: 'admin.tabMedia',
    descKey: 'admin.descMedia',
    group: 'tools'
  }
]

export const LEGACY_TAB_TO_PATH: Record<string, string> = {
  products: '/admin/products',
  orders: '/admin/orders',
  brands: '/admin/brands',
  categories: '/admin/categories',
  users: '/admin/users',
  roles: '/admin/roles',
  permissions: '/admin/permissions',
  languages: '/admin/languages'
}

export function getVisibleAdminSections(user: UserProfile | null): AdminSectionKey[] {
  if (!user) return []

  const isAdmin = user.role.name === 'ADMIN'
  const permissions = user.role.permissions
  const orderAccess = getOrderManagementAccess(permissions)
  const coreSections: AdminSectionKey[] = []

  if (
    isAdmin ||
    user.role.name === 'SELLER' ||
    permissions.some(
      (p) => p.path.startsWith('/manage-product') || p.path.startsWith('/product-translations')
    )
  ) {
    coreSections.push('products')
  }

  if (orderAccess.list) {
    coreSections.push('orders')
  }

  if (
    isAdmin ||
    permissions.some((p) => p.path.startsWith('/categories') || p.path.startsWith('/category-translations'))
  ) {
    coreSections.push('categories')
  }

  if (
    isAdmin ||
    permissions.some((p) => p.path.startsWith('/brands') || p.path.startsWith('/brand-translations'))
  ) {
    coreSections.push('brands')
  }

  if (isAdmin || permissions.some((p) => p.path.startsWith('/users'))) {
    coreSections.push('users')
  }

  if (isAdmin || permissions.some((p) => p.path.startsWith('/roles'))) {
    coreSections.push('roles')
  }

  if (isAdmin || permissions.some((p) => p.path.startsWith('/permissions'))) {
    coreSections.push('permissions')
  }

  if (isAdmin || permissions.some((p) => p.path.startsWith('/languages'))) {
    coreSections.push('languages')
  }

  if (coreSections.length === 0) return []

  const hasMediaAccess =
    isAdmin ||
    user.role.name === 'SELLER' ||
    permissions.some(
      (p) =>
        p.method === 'POST' &&
        (p.path === '/media/images/upload' || p.path === '/media/images/upload/presigned-url')
    )

  return hasMediaAccess
    ? ['overview', ...coreSections, 'media']
    : ['overview', ...coreSections]
}

export function canAccessAdmin(user: UserProfile | null): boolean {
  return getVisibleAdminSections(user).length > 0
}

export function getAdminSectionByPath(pathname: string): AdminNavItem | undefined {
  const normalized = pathname.replace(/\/+$/, '') || '/'
  if (normalized === '/admin') {
    return ADMIN_NAV_ITEMS.find((item) => item.key === 'overview')
  }
  return ADMIN_NAV_ITEMS.find((item) => item.key !== 'overview' && normalized === item.path)
}

export { MANAGE_ORDERS_PATH }
