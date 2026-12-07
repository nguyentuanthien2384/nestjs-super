import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { ArrowLeft, ShieldAlert } from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import { getVisibleAdminSections, type AdminSectionKey } from '../../lib/adminAccess'
import { useI18n } from '../../lib/i18n'
import { getOrderManagementAccess } from '../../lib/orderManagement'
import OrdersAdminTab from './OrdersAdminTab'

interface AdminSectionGuardProps {
  section: AdminSectionKey
  children: ReactNode
}

export default function AdminSectionGuard({ section, children }: AdminSectionGuardProps) {
  const { user } = useAuth()
  const { t } = useI18n()

  const allowed = getVisibleAdminSections(user).includes(section)

  if (!allowed) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center rounded-3xl border border-stone-200/80 bg-white px-6 py-14 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-600">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h2 className="mt-4 text-lg font-extrabold text-stone-900">
          {t('admin.sectionForbiddenTitle')}
        </h2>
        <p className="mt-1 max-w-md text-sm text-stone-500">
          {t('admin.sectionForbiddenDesc', { role: user?.role.name ?? '' })}
        </p>
        <Link
          to="/admin"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-orange-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-orange-700"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('admin.backToOverview')}
        </Link>
      </div>
    )
  }

  return <>{children}</>
}

export function OrdersAdminRoute() {
  const { user } = useAuth()
  if (!user) return null
  const orderAccess = getOrderManagementAccess(user.role.permissions)
  return (
    <OrdersAdminTab
      key={user.id}
      canViewDetail={orderAccess.detail}
      canUpdate={orderAccess.update}
    />
  )
}

