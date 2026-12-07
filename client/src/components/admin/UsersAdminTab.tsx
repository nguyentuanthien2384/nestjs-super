import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import {
  CheckCircle2,
  Eye,
  Loader2,
  MessageCircle,
  Pencil,
  Plus,
  Trash2,
  Users,
  X
} from 'lucide-react'
import ImageUploadButton from '../ImageUploadButton'
import Pagination from '../Pagination'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import { formatDate, getApiErrorMessage, getInitials, getValidImageUrl } from '../../lib/format'
import http from '../../lib/http'
import { useI18n } from '../../lib/i18n'
import type {
  AdminUser,
  PaginatedRes,
  PermissionSummary,
  Role,
  UserProfile,
  UserStatus
} from '../../types/api'

const STATUS_BADGES: Record<UserStatus, string> = {
  ACTIVE: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20',
  INACTIVE: 'bg-amber-50 text-amber-700 ring-1 ring-amber-600/20',
  BLOCKED: 'bg-red-50 text-red-700 ring-1 ring-red-600/20'
}

export default function UsersAdminTab() {
  const { user: currentUser } = useAuth()
  const { lang } = useI18n()
  const toast = useToast()

  const [users, setUsers] = useState<AdminUser[]>([])
  const [roles, setRoles] = useState<Role[]>([])
  const [page, setPage] = useState(1)
  const [totalItems, setTotalItems] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [isLoading, setIsLoading] = useState(true)

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<AdminUser | null>(null)
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [phoneNumber, setPhoneNumber] = useState('')
  const [avatar, setAvatar] = useState('')
  const [status, setStatus] = useState<UserStatus>('ACTIVE')
  const [roleId, setRoleId] = useState<number>(0)
  const [password, setPassword] = useState('')
  const [saving, setSaving] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState<AdminUser | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [failedAvatars, setFailedAvatars] = useState<Record<number, boolean>>({})

  const [detailUser, setDetailUser] = useState<UserProfile | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)

  const detailPermissionsByModule = useMemo(() => {
    if (!detailUser) return []
    const groups = new Map<string, PermissionSummary[]>()
    for (const p of detailUser.role.permissions) {
      const key = p.module || 'Khác'
      const list = groups.get(key)
      if (list) list.push(p)
      else groups.set(key, [p])
    }
    return Array.from(groups.entries())
  }, [detailUser])

  const openDetail = async (userId: number) => {
    setDetailUser(null)
    setDetailLoading(true)
    try {
      const res = await http.get<UserProfile>(`/users/${userId}`)
      setDetailUser(res.data)
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể tải thông tin chi tiết người dùng.'))
    } finally {
      setDetailLoading(false)
    }
  }

  const fetchUsers = useCallback(async () => {
    setIsLoading(true)
    try {
      const res = await http.get<PaginatedRes<AdminUser>>('/users', {
        params: { page, limit: 10 }
      })
      setUsers(res.data.data)
      setTotalItems(res.data.totalItems)
      setTotalPages(Math.max(1, res.data.totalPages))
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể tải danh sách người dùng.'))
    } finally {
      setIsLoading(false)
    }
  }, [page, toast])

  useEffect(() => {
    void fetchUsers()
  }, [fetchUsers])

  useEffect(() => {
    let active = true
    http
      .get<PaginatedRes<Role>>('/roles', { params: { page: 1, limit: 100 } })
      .then((res) => {
        if (!active) return
        setRoles(res.data.data)
        if (res.data.data.length > 0) {
          setRoleId((prev) => prev || res.data.data[0].id)
        }
      })
      .catch(() => {
        // Non-blocking
      })
    return () => {
      active = false
    }
  }, [])

  const openCreate = () => {
    setEditing(null)
    setEmail('')
    setName('')
    setPhoneNumber('')
    setAvatar('')
    setStatus('ACTIVE')
    setRoleId(roles[0]?.id ?? 0)
    setPassword('')
    setModalOpen(true)
  }

  const openEdit = (u: AdminUser) => {
    setEditing(u)
    setEmail(u.email)
    setName(u.name)
    setPhoneNumber(u.phoneNumber)
    setAvatar(u.avatar ?? '')
    setStatus(u.status)
    setRoleId(u.roleId)
    setPassword('')
    setModalOpen(true)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const cleanEmail = email.trim()
    const cleanName = name.trim()
    const cleanPhone = phoneNumber.trim()
    if (!cleanEmail || !cleanName) {
      toast.warning('Vui lòng nhập email và họ tên.')
      return
    }
    if (cleanPhone.length < 9 || cleanPhone.length > 15) {
      toast.warning('Số điện thoại phải từ 9 đến 15 ký tự.')
      return
    }
    if (!editing && (password.length < 6 || password.length > 100)) {
      toast.warning('Mật khẩu phải từ 6 đến 100 ký tự.')
      return
    }
    if (editing && password && (password.length < 6 || password.length > 100)) {
      toast.warning('Mật khẩu mới phải từ 6 đến 100 ký tự.')
      return
    }
    if (!roleId) {
      toast.warning('Vui lòng chọn vai trò.')
      return
    }

    const basePayload = {
      email: cleanEmail,
      name: cleanName,
      phoneNumber: cleanPhone,
      avatar: avatar.trim() || null,
      status,
      roleId: Number(roleId)
    }

    setSaving(true)
    try {
      if (editing) {
        await http.put(
          `/users/${editing.id}`,
          password ? { ...basePayload, password } : basePayload
        )
        toast.success('Đã cập nhật người dùng.')
      } else {
        await http.post('/users', { ...basePayload, password })
        toast.success('Đã tạo người dùng mới.')
      }
      setModalOpen(false)
      await fetchUsers()
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể lưu người dùng.'))
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await http.delete(`/users/${deleteTarget.id}`)
      toast.success(`Đã xóa người dùng "${deleteTarget.name}".`)
      setDeleteTarget(null)
      if (users.length === 1 && page > 1) {
        setPage((p) => p - 1)
      } else {
        await fetchUsers()
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể xóa người dùng.'))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200/80 bg-white p-4">
        <p className="text-xs font-semibold text-stone-500">
          Tổng cộng <span className="font-bold text-stone-900">{totalItems}</span> người dùng
        </p>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-orange-600 px-4 text-xs font-bold text-white shadow-xs transition hover:bg-orange-700"
        >
          <Plus className="h-4 w-4" />
          Thêm người dùng
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white">
        {isLoading ? (
          <div className="flex min-h-48 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-orange-600" />
          </div>
        ) : users.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-14 text-center">
            <Users className="h-9 w-9 text-stone-300" />
            <p className="text-sm font-semibold text-stone-700">Chưa có người dùng nào</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-100 bg-stone-50/70 text-[11px] font-bold uppercase tracking-wider text-stone-500">
                <tr>
                  <th className="px-4 py-3">Người dùng</th>
                  <th className="px-4 py-3">Số điện thoại</th>
                  <th className="px-4 py-3">Vai trò</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {users.map((u) => {
                  const avatarUrl = getValidImageUrl(u.avatar)
                  const isSelf = currentUser?.id === u.id
                  return (
                    <tr key={u.id} className="transition hover:bg-stone-50/60">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {avatarUrl && !failedAvatars[u.id] ? (
                            <img
                              src={avatarUrl}
                              alt={u.name}
                              onError={() =>
                                setFailedAvatars((prev) => ({ ...prev, [u.id]: true }))
                              }
                              className="h-9 w-9 shrink-0 rounded-xl object-cover"
                            />
                          ) : (
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-100 text-xs font-bold text-orange-700">
                              {getInitials(u.name)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-stone-900">{u.name}</p>
                            <p className="truncate text-xs text-stone-500">{u.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-stone-600">{u.phoneNumber}</td>
                      <td className="px-4 py-3">
                        <span className="inline-flex rounded-md bg-orange-50 px-2 py-0.5 text-[11px] font-bold text-orange-700 ring-1 ring-orange-600/15">
                          {u.role.name}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_BADGES[u.status]}`}
                        >
                          {u.status}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => void openDetail(u.id)}
                            title="Xem chi tiết & quyền hạn"
                            className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-800"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          {!isSelf && (
                            <Link
                              to={`/chat?to=${u.id}&name=${encodeURIComponent(u.name)}`}
                              title="Nhắn tin"
                              className="rounded-lg p-1.5 text-stone-500 hover:bg-orange-50 hover:text-orange-600"
                            >
                              <MessageCircle className="h-4 w-4" />
                            </Link>
                          )}
                          <button
                            type="button"
                            disabled={isSelf}
                            title={isSelf ? 'Không thể tự sửa tài khoản đang đăng nhập' : 'Chỉnh sửa'}
                            onClick={() => openEdit(u)}
                            className="rounded-lg p-1.5 text-stone-500 hover:bg-orange-50 hover:text-orange-600 disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            disabled={isSelf}
                            title={isSelf ? 'Không thể tự xóa tài khoản đang đăng nhập' : 'Xóa'}
                            onClick={() => setDeleteTarget(u)}
                            className="rounded-lg p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-stone-200 bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-stone-100 pb-3">
              <h2 className="text-base font-extrabold text-stone-900">
                {editing ? `Cập nhật người dùng #${editing.id}` : 'Thêm người dùng'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-stone-400 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">Email *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 text-sm focus:border-orange-500 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600">
                    Họ và tên *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 text-sm focus:border-orange-500 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600">
                    Số điện thoại *
                  </label>
                  <input
                    type="tel"
                    required
                    minLength={9}
                    maxLength={15}
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 text-sm focus:border-orange-500 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600">
                    Vai trò *
                  </label>
                  <select
                    required
                    value={roleId}
                    onChange={(e) => setRoleId(Number(e.target.value))}
                    className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 text-sm focus:border-orange-500 focus:bg-white focus:outline-none"
                  >
                    <option value={0} disabled>
                      Chọn vai trò
                    </option>
                    {roles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600">
                    Trạng thái *
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as UserStatus)}
                    className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 text-sm focus:border-orange-500 focus:bg-white focus:outline-none"
                  >
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="INACTIVE">INACTIVE</option>
                    <option value="BLOCKED">BLOCKED</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  Mật khẩu (tối thiểu 6 ký tự{editing ? ', để trống nếu giữ nguyên' : ' *'})
                </label>
                <input
                  type="password"
                  required={!editing}
                  minLength={6}
                  maxLength={100}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={editing ? 'Để trống nếu không đổi' : '••••••••'}
                  className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 text-sm focus:border-orange-500 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  URL ảnh đại diện (tùy chọn)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="url"
                    value={avatar}
                    onChange={(e) => setAvatar(e.target.value)}
                    placeholder="https://example.com/avatar.jpg"
                    className="h-10 flex-1 rounded-xl border border-stone-200 bg-stone-50 px-3.5 text-sm focus:border-orange-500 focus:bg-white focus:outline-none"
                  />
                  <ImageUploadButton
                    compact
                    onUploaded={([url]) => {
                      if (url) setAvatar(url)
                    }}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-9 rounded-xl border border-stone-200 px-4 text-xs font-semibold text-stone-600"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-orange-600 px-4 text-xs font-bold text-white hover:bg-orange-700 disabled:opacity-50"
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                  Lưu
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {(detailLoading || detailUser) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-stone-200 bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-stone-100 pb-3">
              <h2 className="text-base font-extrabold text-stone-900">
                {detailUser ? `Chi tiết người dùng #${detailUser.id}` : 'Chi tiết người dùng'}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setDetailUser(null)
                  setDetailLoading(false)
                }}
                className="rounded-lg p-1 text-stone-400 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {detailLoading || !detailUser ? (
              <div className="flex min-h-40 items-center justify-center">
                <Loader2 className="h-6 w-6 animate-spin text-orange-600" />
              </div>
            ) : (
              <div className="space-y-4">
                <dl className="grid grid-cols-1 gap-3 rounded-2xl bg-stone-50 p-4 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="text-stone-400">Họ tên</dt>
                    <dd className="mt-0.5 font-bold text-stone-900">{detailUser.name}</dd>
                  </div>
                  <div>
                    <dt className="text-stone-400">Email</dt>
                    <dd className="mt-0.5 font-semibold text-stone-800">{detailUser.email}</dd>
                  </div>
                  <div>
                    <dt className="text-stone-400">Số điện thoại</dt>
                    <dd className="mt-0.5 font-semibold text-stone-800">{detailUser.phoneNumber || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-stone-400">Vai trò & Trạng thái</dt>
                    <dd className="mt-0.5 font-semibold text-stone-800">
                      {detailUser.role.name} · {detailUser.status}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-stone-400">Ngày tạo</dt>
                    <dd className="mt-0.5 text-stone-700">{formatDate(detailUser.createdAt, true, lang)}</dd>
                  </div>
                  <div>
                    <dt className="text-stone-400">Cập nhật gần nhất</dt>
                    <dd className="mt-0.5 text-stone-700">{formatDate(detailUser.updatedAt, true, lang)}</dd>
                  </div>
                </dl>

                <div>
                  <p className="mb-2 text-xs font-bold uppercase tracking-wider text-stone-600">
                    Quyền hạn hiệu lực ({detailUser.role.permissions.length})
                  </p>
                  <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
                    {detailPermissionsByModule.map(([mod, perms]) => (
                      <div key={mod} className="rounded-xl border border-stone-200 bg-white p-3">
                        <p className="mb-1.5 text-xs font-bold text-stone-800">
                          {mod} ({perms.length})
                        </p>
                        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                          {perms.map((p) => (
                            <div
                              key={p.id}
                              className="rounded-lg bg-stone-50 px-2.5 py-1.5 text-[11px]"
                            >
                              <p className="truncate font-semibold text-stone-800">{p.name}</p>
                              <p className="truncate font-mono text-[10px] text-stone-500">
                                {p.method} {p.path}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-3xl border border-stone-200 bg-white p-6 shadow-2xl">
            <h3 className="text-base font-extrabold text-stone-900">Xác nhận xóa</h3>
            <p className="mt-2 text-sm text-stone-600">
              Xóa tài khoản <strong>{deleteTarget.email}</strong>?
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="h-9 rounded-xl border border-stone-200 px-4 text-xs font-semibold text-stone-600"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleDelete()}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-red-600 px-4 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {deleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Xóa
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

