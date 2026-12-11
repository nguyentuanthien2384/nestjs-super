import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { CheckCircle2, Eye, Globe, Loader2, Pencil, Plus, Trash2, X } from 'lucide-react'
import RecordDetailsDialog from './RecordDetailsDialog'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import { getApiErrorMessage } from '../../lib/format'
import http from '../../lib/http'
import { useI18n } from '../../lib/i18n'
import type { GetLanguagesRes, Language } from '../../types/api'

export default function LanguagesAdminTab() {
  const { user } = useAuth()
  const { t } = useI18n()
  const toast = useToast()
  const canView = user?.role.permissions.some((p) => p.method === 'GET' && p.path === '/languages/:languageId')
  const [detailsId, setDetailsId] = useState<string | null>(null)

  const [languages, setLanguages] = useState<Language[]>([])
  const [isLoading, setIsLoading] = useState(true)

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Language | null>(null)
  const [id, setId] = useState('')
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState<Language | null>(null)
  const [deleting, setDeleting] = useState(false)

  const fetchLanguages = useCallback(async () => {
    setIsLoading(true)
    try {
      const res = await http.get<GetLanguagesRes>('/languages')
      setLanguages(res.data.data)
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể tải danh sách ngôn ngữ.'))
    } finally {
      setIsLoading(false)
    }
  }, [toast])

  useEffect(() => {
    void fetchLanguages()
  }, [fetchLanguages])

  const openCreate = () => {
    setEditing(null)
    setId('')
    setName('')
    setModalOpen(true)
  }

  const openEdit = (lang: Language) => {
    setEditing(lang)
    setId(lang.id)
    setName(lang.name)
    setModalOpen(true)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const cleanId = id.trim()
    const cleanName = name.trim()
    if (!cleanId || !cleanName) {
      toast.warning('Vui lòng nhập mã và tên ngôn ngữ.')
      return
    }
    setSaving(true)
    try {
      if (editing) {
        await http.put(`/languages/${editing.id}`, { name: cleanName })
        toast.success('Đã cập nhật ngôn ngữ.')
      } else {
        await http.post('/languages', { id: cleanId, name: cleanName })
        toast.success('Đã thêm ngôn ngữ mới.')
      }
      setModalOpen(false)
      await fetchLanguages()
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể lưu ngôn ngữ.'))
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await http.delete(`/languages/${deleteTarget.id}`)
      toast.success(`Đã xóa ngôn ngữ "${deleteTarget.name}".`)
      setDeleteTarget(null)
      await fetchLanguages()
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể xóa ngôn ngữ.'))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200/80 bg-white p-4">
        <p className="text-xs font-semibold text-stone-500">
          Tổng cộng <span className="font-bold text-stone-900">{languages.length}</span> ngôn ngữ
        </p>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-orange-600 px-4 text-xs font-bold text-white shadow-xs transition hover:bg-orange-700"
        >
          <Plus className="h-4 w-4" />
          Thêm ngôn ngữ
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white">
        {isLoading ? (
          <div className="flex min-h-48 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-orange-600" />
          </div>
        ) : languages.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-14 text-center">
            <Globe className="h-9 w-9 text-stone-300" />
            <p className="text-sm font-semibold text-stone-700">Chưa có ngôn ngữ nào</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-100 bg-stone-50/70 text-[11px] font-bold uppercase tracking-wider text-stone-500">
                <tr>
                  <th className="px-4 py-3">Mã ngôn ngữ</th>
                  <th className="px-4 py-3">Tên hiển thị</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {languages.map((lang) => (
                  <tr key={lang.id} className="transition hover:bg-stone-50/60">
                    <td className="px-4 py-3">
                      <span className="inline-flex rounded-md bg-stone-100 px-2 py-0.5 font-mono text-xs font-bold text-stone-700">
                        {lang.id}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-semibold text-stone-900">{lang.name}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1.5">
                        {canView && (
                          <button type="button" onClick={() => setDetailsId(lang.id)} aria-label={t('admin.languageDetail')} title={t('admin.languageDetail')} className="rounded-lg p-1.5 text-stone-500 hover:bg-orange-50 hover:text-orange-600">
                            <Eye className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEdit(lang)}
                          className="rounded-lg p-1.5 text-stone-500 hover:bg-orange-50 hover:text-orange-600"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(lang)}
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

      {detailsId !== null && canView && (
        <RecordDetailsDialog<Language>
          endpoint={`/languages/${encodeURIComponent(detailsId)}`}
          title="admin.languageDetail"
          fields={(record) => [['admin.detailName', record.name]]}
          onClose={() => setDetailsId(null)}
        />
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-3xl border border-stone-200 bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-stone-100 pb-3">
              <h2 className="text-base font-extrabold text-stone-900">
                {editing ? `Sửa ngôn ngữ (${editing.id})` : 'Thêm ngôn ngữ'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-stone-400 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  Mã ngôn ngữ (tối đa 10 ký tự) *
                </label>
                <input
                  type="text"
                  required
                  maxLength={10}
                  disabled={Boolean(editing)}
                  value={id}
                  onChange={(e) => setId(e.target.value)}
                  placeholder="vi, en, ja…"
                  className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 font-mono text-sm disabled:bg-stone-100 disabled:text-stone-500 focus:border-orange-500 focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  Tên ngôn ngữ *
                </label>
                <input
                  type="text"
                  required
                  maxLength={500}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Tiếng Việt"
                  className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 text-sm focus:border-orange-500 focus:bg-white focus:outline-none"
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
              Xóa ngôn ngữ <strong>{deleteTarget.name}</strong> ({deleteTarget.id})?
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

