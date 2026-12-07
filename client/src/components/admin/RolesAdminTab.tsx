import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { CheckCircle2, Eye, Loader2, Pencil, Plus, Shield, Trash2, X } from 'lucide-react'
import Pagination from '../Pagination'
import { useToast } from '../../contexts/ToastContext'
import { getApiErrorMessage } from '../../lib/format'
import http from '../../lib/http'
import type { PaginatedRes, Permission, Role, RoleDetail } from '../../types/api'

const BASE_ROLE_NAMES = new Set(['ADMIN', 'CLIENT', 'SELLER'])

export default function RolesAdminTab() {
  const toast = useToast()

  const [roles, setRoles] = useState<Role[]>([])
  const [page, setPage] = useState(1)
  const [totalItems, setTotalItems] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [isLoading, setIsLoading] = useState(true)

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Role | null>(null)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [isActive, setIsActive] = useState(true)
  const [allPermissions, setAllPermissions] = useState<Permission[]>([])
  const [selectedPermissionIds, setSelectedPermissionIds] = useState<number[]>([])
  const [saving, setSaving] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState<Role | null>(null)
  const [deleting, setDeleting] = useState(false)

  const [viewRole, setViewRole] = useState<RoleDetail | null>(null)
  const [viewLoading, setViewLoading] = useState(false)

  const fetchRoles = useCallback(async () => {
    setIsLoading(true)
    try {
      const res = await http.get<PaginatedRes<Role>>('/roles', {
        params: { page, limit: 10 }
      })
      setRoles(res.data.data)
      setTotalItems(res.data.totalItems)
      setTotalPages(Math.max(1, res.data.totalPages))
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể tải danh sách vai trò.'))
    } finally {
      setIsLoading(false)
    }
  }, [page, toast])

  useEffect(() => {
    void fetchRoles()
  }, [fetchRoles])

  const permissionsByModule = useMemo(() => {
    const groups = new Map<string, Permission[]>()
    for (const p of allPermissions) {
      const key = p.module || 'Khác'
      const list = groups.get(key)
      if (list) list.push(p)
      else groups.set(key, [p])
    }
    return Array.from(groups.entries())
  }, [allPermissions])

  const viewPermissionsByModule = useMemo(() => {
    if (!viewRole) return []
    const groups = new Map<string, Permission[]>()
    for (const p of viewRole.permissions) {
      const key = p.module || 'Khác'
      const list = groups.get(key)
      if (list) list.push(p)
      else groups.set(key, [p])
    }
    return Array.from(groups.entries())
  }, [viewRole])

  const openViewDetail = async (role: Role) => {
    setViewRole(null)
    setViewLoading(true)
    try {
      const res = await http.get<RoleDetail>(`/roles/${role.id}`)
      setViewRole(res.data)
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể tải chi tiết vai trò.'))
    } finally {
      setViewLoading(false)
    }
  }

  const openCreate = () => {
    setEditing(null)
    setName('')
    setDescription('')
    setIsActive(true)
    setSelectedPermissionIds([])
    setModalOpen(true)
  }

  const openEdit = async (role: Role) => {
    setEditing(role)
    setName(role.name)
    setDescription(role.description)
    setIsActive(role.isActive)
    setModalOpen(true)
    setLoadingDetail(true)
    try {
      const [detailRes, permsRes] = await Promise.all([
        http.get<RoleDetail>(`/roles/${role.id}`),
        http.get<PaginatedRes<Permission>>('/permissions', { params: { page: 1, limit: 200 } })
      ])
      setAllPermissions(permsRes.data.data)
      setSelectedPermissionIds(detailRes.data.permissions.map((p) => p.id))
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể tải chi tiết quyền hạn của vai trò.'))
      setModalOpen(false)
    } finally {
      setLoadingDetail(false)
    }
  }

  const togglePermission = (id: number) => {
    setSelectedPermissionIds((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    )
  }

  const toggleModulePermissions = (perms: Permission[]) => {
    const ids = perms.map((p) => p.id)
    const allChecked = ids.every((id) => selectedPermissionIds.includes(id))
    setSelectedPermissionIds((prev) => {
      if (allChecked) {
        const removeSet = new Set(ids)
        return prev.filter((id) => !removeSet.has(id))
      }
      return Array.from(new Set([...prev, ...ids]))
    })
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const cleanName = name.trim()
    if (!cleanName) {
      toast.warning('Vui lòng nhập tên vai trò.')
      return
    }
    setSaving(true)
    try {
      if (editing) {
        await http.put(`/roles/${editing.id}`, {
          name: cleanName,
          description: description.trim(),
          isActive,
          permissionIds: selectedPermissionIds
        })
        toast.success('Đã cập nhật vai trò và phân quyền.')
      } else {
        await http.post('/roles', {
          name: cleanName,
          description: description.trim(),
          isActive
        })
        toast.success('Đã tạo vai trò mới.')
      }
      setModalOpen(false)
      await fetchRoles()
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể lưu vai trò.'))
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await http.delete(`/roles/${deleteTarget.id}`)
      toast.success(`Đã xóa vai trò "${deleteTarget.name}".`)
      setDeleteTarget(null)
      if (roles.length === 1 && page > 1) {
        setPage((p) => p - 1)
      } else {
        await fetchRoles()
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể xóa vai trò.'))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200/80 bg-white p-4">
        <p className="text-xs font-semibold text-stone-500">
          Tổng cộng <span className="font-bold text-stone-900">{totalItems}</span> vai trò
        </p>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-orange-600 px-4 text-xs font-bold text-white shadow-xs transition hover:bg-orange-700"
        >
          <Plus className="h-4 w-4" />
          Thêm vai trò
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white">
        {isLoading ? (
          <div className="flex min-h-48 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-orange-600" />
          </div>
        ) : roles.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-14 text-center">
            <Shield className="h-9 w-9 text-stone-300" />
            <p className="text-sm font-semibold text-stone-700">Chưa có vai trò nào</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-100 bg-stone-50/70 text-[11px] font-bold uppercase tracking-wider text-stone-500">
                <tr>
                  <th className="px-4 py-3">ID</th>
                  <th className="px-4 py-3">Tên vai trò</th>
                  <th className="px-4 py-3">Mô tả</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {roles.map((role) => {
                  const isBaseRole = BASE_ROLE_NAMES.has(role.name)
                  return (
                    <tr key={role.id} className="transition hover:bg-stone-50/60">
                      <td className="px-4 py-3 font-mono text-xs text-stone-500">#{role.id}</td>
                      <td className="px-4 py-3 font-bold text-stone-900">{role.name}</td>
                      <td className="px-4 py-3 text-xs text-stone-500">{role.description || '—'}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            role.isActive
                              ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20'
                              : 'bg-stone-100 text-stone-600 ring-1 ring-stone-300'
                          }`}
                        >
                          {role.isActive ? 'Hoạt động' : 'Tạm khóa'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => void openViewDetail(role)}
                            title="Xem quyền hạn"
                            className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-800"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            disabled={isBaseRole}
                            title={
                              isBaseRole
                                ? 'Vai trò mặc định của hệ thống không thể chỉnh sửa qua API'
                                : 'Chỉnh sửa'
                            }
                            onClick={() => void openEdit(role)}
                            className="rounded-lg p-1.5 text-stone-500 hover:bg-orange-50 hover:text-orange-600 disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            disabled={isBaseRole}
                            title={
                              isBaseRole
                                ? 'Vai trò mặc định của hệ thống không thể xóa'
                                : 'Xóa'
                            }
                            onClick={() => setDeleteTarget(role)}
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
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-stone-200 bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-stone-100 pb-3">
              <h2 className="text-base font-extrabold text-stone-900">
                {editing ? `Chỉnh sửa vai trò: ${editing.name}` : 'Thêm vai trò mới'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-stone-400 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {loadingDetail ? (
              <div className="flex min-h-40 items-center justify-center">
                <Loader2 className="h-6 w-6 animate-spin text-orange-600" />
              </div>
            ) : (
              <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-stone-600">
                      Tên vai trò *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={500}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 text-sm focus:border-orange-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div className="flex items-end">
                    <label className="flex h-10 w-full items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3.5 text-sm font-medium text-stone-700">
                      <input
                        type="checkbox"
                        checked={isActive}
                        onChange={(e) => setIsActive(e.target.checked)}
                        className="h-4 w-4 accent-orange-600"
                      />
                      Đang kích hoạt
                    </label>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600">Mô tả</label>
                  <input
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 text-sm focus:border-orange-500 focus:bg-white focus:outline-none"
                  />
                </div>

                {editing && (
                  <div className="space-y-3 rounded-2xl border border-stone-200/80 bg-stone-50/70 p-4">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold uppercase tracking-wider text-stone-700">
                        Quyền hạn ({selectedPermissionIds.length}/{allPermissions.length})
                      </p>
                    </div>
                    <div className="max-h-72 space-y-3 overflow-y-auto pr-1">
                      {permissionsByModule.map(([mod, perms]) => {
                        const allChecked = perms.every((p) =>
                          selectedPermissionIds.includes(p.id)
                        )
                        return (
                          <div
                            key={mod}
                            className="rounded-xl border border-stone-200 bg-white p-3"
                          >
                            <label className="mb-2 flex items-center justify-between border-b border-stone-100 pb-2 text-xs font-bold text-stone-800">
                              <span>{mod}</span>
                              <span className="flex items-center gap-1.5 font-semibold text-orange-600">
                                <input
                                  type="checkbox"
                                  checked={allChecked}
                                  onChange={() => toggleModulePermissions(perms)}
                                  className="h-3.5 w-3.5 accent-orange-600"
                                />
                                Chọn tất cả
                              </span>
                            </label>
                            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                              {perms.map((p) => (
                                <label
                                  key={p.id}
                                  className="flex items-start gap-2 rounded-lg p-1.5 text-xs hover:bg-stone-50"
                                >
                                  <input
                                    type="checkbox"
                                    checked={selectedPermissionIds.includes(p.id)}
                                    onChange={() => togglePermission(p.id)}
                                    className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-orange-600"
                                  />
                                  <span className="min-w-0">
                                    <span className="block truncate font-semibold text-stone-800">
                                      {p.name}
                                    </span>
                                    <span className="block truncate font-mono text-[10px] text-stone-400">
                                      {p.method} {p.path}
                                    </span>
                                  </span>
                                </label>
                              ))}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}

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
            )}
          </div>
        </div>
      )}

      {(viewLoading || viewRole) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-stone-200 bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-stone-100 pb-3">
              <div>
                <h2 className="text-base font-extrabold text-stone-900">
                  {viewRole ? `Chi tiết vai trò: ${viewRole.name}` : 'Chi tiết vai trò'}
                </h2>
                {viewRole && (
                  <p className="mt-0.5 text-xs text-stone-500">
                    {viewRole.description || '—'} · {viewRole.permissions.length} quyền hạn
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setViewRole(null)
                  setViewLoading(false)
                }}
                className="rounded-lg p-1 text-stone-400 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {viewLoading || !viewRole ? (
              <div className="flex min-h-40 items-center justify-center">
                <Loader2 className="h-6 w-6 animate-spin text-orange-600" />
              </div>
            ) : (
              <div className="space-y-3">
                {viewPermissionsByModule.length === 0 ? (
                  <p className="rounded-2xl bg-stone-50 p-6 text-center text-xs text-stone-500">
                    Vai trò này chưa được gán quyền nào.
                  </p>
                ) : (
                  <div className="max-h-[60vh] space-y-3 overflow-y-auto pr-1">
                    {viewPermissionsByModule.map(([mod, perms]) => (
                      <div key={mod} className="rounded-2xl border border-stone-200 bg-stone-50/50 p-3.5">
                        <p className="mb-2 text-xs font-bold uppercase tracking-wider text-stone-700">
                          {mod} ({perms.length})
                        </p>
                        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                          {perms.map((p) => (
                            <div
                              key={p.id}
                              className="rounded-xl border border-stone-200/80 bg-white px-3 py-2 text-xs"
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
                )}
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
              Xóa vai trò <strong>{deleteTarget.name}</strong>?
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

