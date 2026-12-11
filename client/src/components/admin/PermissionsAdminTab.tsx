import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { CheckCircle2, Eye, KeyRound, Loader2, Pencil, Plus, Trash2, X } from 'lucide-react'
import Pagination from '../Pagination'
import RecordDetailsDialog from './RecordDetailsDialog'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import { getApiErrorMessage } from '../../lib/format'
import http from '../../lib/http'
import { useI18n } from '../../lib/i18n'
import type { HttpMethod, PaginatedRes, Permission } from '../../types/api'

const HTTP_METHODS: HttpMethod[] = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS', 'HEAD']

const METHOD_BADGE: Record<HttpMethod, string> = {
  GET: 'bg-sky-50 text-sky-700 ring-1 ring-sky-600/20',
  POST: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20',
  PUT: 'bg-amber-50 text-amber-700 ring-1 ring-amber-600/20',
  DELETE: 'bg-red-50 text-red-700 ring-1 ring-red-600/20',
  PATCH: 'bg-purple-50 text-purple-700 ring-1 ring-purple-600/20',
  OPTIONS: 'bg-stone-100 text-stone-700 ring-1 ring-stone-300',
  HEAD: 'bg-stone-100 text-stone-700 ring-1 ring-stone-300'
}

export default function PermissionsAdminTab() {
  const { user } = useAuth()
  const { t } = useI18n()
  const toast = useToast()
  const canView = user?.role.permissions.some((p) => p.method === 'GET' && p.path === '/permissions/:permissionId')
  const [detailsId, setDetailsId] = useState<number | null>(null)

  const [permissions, setPermissions] = useState<Permission[]>([])
  const [page, setPage] = useState(1)
  const [totalItems, setTotalItems] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [isLoading, setIsLoading] = useState(true)

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Permission | null>(null)
  const [name, setName] = useState('')
  const [moduleName, setModuleName] = useState('')
  const [path, setPath] = useState('')
  const [method, setMethod] = useState<HttpMethod>('GET')
  const [saving, setSaving] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState<Permission | null>(null)
  const [deleting, setDeleting] = useState(false)

  const fetchPermissions = useCallback(async () => {
    setIsLoading(true)
    try {
      const res = await http.get<PaginatedRes<Permission>>('/permissions', {
        params: { page, limit: 15 }
      })
      setPermissions(res.data.data)
      setTotalItems(res.data.totalItems)
      setTotalPages(Math.max(1, res.data.totalPages))
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể tải danh sách phân quyền.'))
    } finally {
      setIsLoading(false)
    }
  }, [page, toast])

  useEffect(() => {
    void fetchPermissions()
  }, [fetchPermissions])

  const openCreate = () => {
    setEditing(null)
    setName('')
    setModuleName('')
    setPath('/')
    setMethod('GET')
    setModalOpen(true)
  }

  const openEdit = (p: Permission) => {
    setEditing(p)
    setName(p.name)
    setModuleName(p.module)
    setPath(p.path)
    setMethod(p.method)
    setModalOpen(true)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const payload = {
      name: name.trim(),
      module: moduleName.trim(),
      path: path.trim(),
      method
    }
    if (!payload.name || !payload.module || !payload.path) {
      toast.warning('Vui lòng nhập đầy đủ tên, module và đường dẫn.')
      return
    }
    setSaving(true)
    try {
      if (editing) {
        await http.put(`/permissions/${editing.id}`, payload)
        toast.success('Đã cập nhật phân quyền.')
      } else {
        await http.post('/permissions', payload)
        toast.success('Đã tạo phân quyền mới.')
      }
      setModalOpen(false)
      await fetchPermissions()
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể lưu phân quyền.'))
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await http.delete(`/permissions/${deleteTarget.id}`)
      toast.success(`Đã xóa phân quyền "${deleteTarget.name}".`)
      setDeleteTarget(null)
      if (permissions.length === 1 && page > 1) {
        setPage((p) => p - 1)
      } else {
        await fetchPermissions()
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể xóa phân quyền.'))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200/80 bg-white p-4">
        <p className="text-xs font-semibold text-stone-500">
          Tổng cộng <span className="font-bold text-stone-900">{totalItems}</span> quyền API
        </p>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-orange-600 px-4 text-xs font-bold text-white shadow-xs transition hover:bg-orange-700"
        >
          <Plus className="h-4 w-4" />
          Thêm quyền
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white">
        {isLoading ? (
          <div className="flex min-h-48 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-orange-600" />
          </div>
        ) : permissions.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-14 text-center">
            <KeyRound className="h-9 w-9 text-stone-300" />
            <p className="text-sm font-semibold text-stone-700">Chưa có phân quyền nào</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-100 bg-stone-50/70 text-[11px] font-bold uppercase tracking-wider text-stone-500">
                <tr>
                  <th className="px-4 py-3">Tên quyền</th>
                  <th className="px-4 py-3">Module</th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3">Đường dẫn</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {permissions.map((p) => (
                  <tr key={p.id} className="transition hover:bg-stone-50/60">
                    <td className="px-4 py-3 font-semibold text-stone-900">{p.name}</td>
                    <td className="px-4 py-3 text-xs font-medium text-stone-600">{p.module}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-md px-2 py-0.5 font-mono text-[11px] font-bold ${METHOD_BADGE[p.method]}`}
                      >
                        {p.method}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-stone-600">{p.path}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1.5">
                        {canView && (
                          <button type="button" onClick={() => setDetailsId(p.id)} aria-label={t('admin.permissionDetail')} title={t('admin.permissionDetail')} className="rounded-lg p-1.5 text-stone-500 hover:bg-orange-50 hover:text-orange-600">
                            <Eye className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          className="rounded-lg p-1.5 text-stone-500 hover:bg-orange-50 hover:text-orange-600"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(p)}
                          className="rounded-lg p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />

      {detailsId !== null && canView && (
        <RecordDetailsDialog<Permission>
          endpoint={`/permissions/${detailsId}`}
          title="admin.permissionDetail"
          fields={(record) => [
            ['admin.detailName', record.name], ['admin.detailModule', record.module],
            ['admin.detailMethod', record.method], ['admin.detailPath', record.path],
            ['translations.descriptionLabel', record.description]
          ]}
          onClose={() => setDetailsId(null)}
        />
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl border border-stone-200 bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-stone-100 pb-3">
              <h2 className="text-base font-extrabold text-stone-900">
                {editing ? `Sửa quyền #${editing.id}` : 'Thêm quyền mới'}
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
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  Tên quyền *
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
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600">
                    Module *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={500}
                    value={moduleName}
                    onChange={(e) => setModuleName(e.target.value)}
                    placeholder="PRODUCTS"
                    className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 text-sm focus:border-orange-500 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600">
                    Method *
                  </label>
                  <select
                    value={method}
                    onChange={(e) => setMethod(e.target.value as HttpMethod)}
                    className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 text-sm focus:border-orange-500 focus:bg-white focus:outline-none"
                  >
                    {HTTP_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  Đường dẫn (Path) *
                </label>
                <input
                  type="text"
                  required
                  maxLength={1000}
                  value={path}
                  onChange={(e) => setPath(e.target.value)}
                  placeholder="/products/:productId"
                  className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 font-mono text-xs focus:border-orange-500 focus:bg-white focus:outline-none"
                />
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

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-3xl border border-stone-200 bg-white p-6 shadow-2xl">
            <h3 className="text-base font-extrabold text-stone-900">Xác nhận xóa</h3>
            <p className="mt-2 text-sm text-stone-600">
              Xóa quyền <strong>{deleteTarget.name}</strong>?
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

