import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { CheckCircle2, FolderTree, Globe, Loader2, Pencil, Plus, Trash2, X } from 'lucide-react'
import ImageUploadButton from '../ImageUploadButton'
import ProductImage from '../ProductImage'
import TranslationsModal from './TranslationsModal'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import { invalidateCatalogCache } from '../../lib/catalogCache'
import { getApiErrorMessage } from '../../lib/format'
import http from '../../lib/http'
import { useI18n } from '../../lib/i18n'
import type { Category, GetCategoriesRes } from '../../types/api'

export default function CategoriesAdminTab() {
  const { user } = useAuth()
  const { t } = useI18n()
  const toast = useToast()

  const canManageTranslations = Boolean(
    user &&
      (user.role.name === 'ADMIN' ||
        user.role.permissions.some((p) => p.path.startsWith('/category-translations')))
  )

  const [categories, setCategories] = useState<Category[]>([])
  const [isLoading, setIsLoading] = useState(true)

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Category | null>(null)
  const [name, setName] = useState('')
  const [logo, setLogo] = useState('')
  const [parentId, setParentId] = useState('')
  const [saving, setSaving] = useState(false)

  const [translationTarget, setTranslationTarget] = useState<Category | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null)
  const [deleting, setDeleting] = useState(false)

  const fetchCategories = useCallback(async () => {
    setIsLoading(true)
    try {
      const res = await http.get<GetCategoriesRes>('/categories', {
        params: { all: true, lang: 'all' }
      })
      setCategories(res.data.data)
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể tải danh sách danh mục.'))
    } finally {
      setIsLoading(false)
    }
  }, [toast])

  useEffect(() => {
    void fetchCategories()
  }, [fetchCategories])

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories]
  )

  const openCreate = () => {
    setEditing(null)
    setName('')
    setLogo('')
    setParentId('')
    setModalOpen(true)
  }

  const openEdit = (cat: Category) => {
    setEditing(cat)
    setName(cat.name)
    setLogo(cat.logo ?? '')
    setParentId(cat.parentCategoryId ? String(cat.parentCategoryId) : '')
    setModalOpen(true)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const cleanName = name.trim()
    if (!cleanName) {
      toast.warning('Vui lòng nhập tên danh mục.')
      return
    }
    const payload = {
      name: cleanName,
      logo: logo.trim() || null,
      parentCategoryId: parentId ? Number(parentId) : null
    }
    setSaving(true)
    try {
      if (editing) {
        await http.put(`/categories/${editing.id}`, payload)
        toast.success('Đã cập nhật danh mục.')
      } else {
        await http.post('/categories', payload)
        toast.success('Đã tạo danh mục mới.')
      }
      invalidateCatalogCache()
      setModalOpen(false)
      await fetchCategories()
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể lưu danh mục.'))
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await http.delete(`/categories/${deleteTarget.id}`)
      toast.success(`Đã xóa danh mục "${deleteTarget.name}".`)
      invalidateCatalogCache()
      setDeleteTarget(null)
      await fetchCategories()
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể xóa danh mục.'))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200/80 bg-white p-4">
        <p className="text-xs font-semibold text-stone-500">
          Tổng cộng <span className="font-bold text-stone-900">{categories.length}</span> danh mục
        </p>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-orange-600 px-4 text-xs font-bold text-white shadow-xs transition hover:bg-orange-700"
        >
          <Plus className="h-4 w-4" />
          Thêm danh mục
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white">
        {isLoading ? (
          <div className="flex min-h-48 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-orange-600" />
          </div>
        ) : categories.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-14 text-center">
            <FolderTree className="h-9 w-9 text-stone-300" />
            <p className="text-sm font-semibold text-stone-700">Chưa có danh mục nào</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-100 bg-stone-50/70 text-[11px] font-bold uppercase tracking-wider text-stone-500">
                <tr>
                  <th className="px-4 py-3">ID</th>
                  <th className="px-4 py-3">Hình ảnh</th>
                  <th className="px-4 py-3">Tên danh mục</th>
                  <th className="px-4 py-3">Danh mục cha</th>
                  <th className="px-4 py-3">Bản dịch</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {categories.map((cat) => (
                  <tr key={cat.id} className="transition hover:bg-stone-50/60">
                    <td className="px-4 py-3 font-mono text-xs text-stone-500">#{cat.id}</td>
                    <td className="px-4 py-3">
                      <ProductImage
                        src={cat.logo}
                        alt={cat.name}
                        compact
                        className="h-10 w-10"
                        roundedClass="rounded-xl"
                      />
                    </td>
                    <td className="px-4 py-3 font-semibold text-stone-900">{cat.name}</td>
                    <td className="px-4 py-3 text-xs text-stone-500">
                      {cat.parentCategoryId
                        ? categoryMap.get(cat.parentCategoryId) ?? `#${cat.parentCategoryId}`
                        : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {cat.categoryTranslations && cat.categoryTranslations.length > 0 ? (
                          cat.categoryTranslations.map((tr) => (
                            <span
                              key={tr.id}
                              className="inline-flex rounded-md bg-stone-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-stone-700"
                            >
                              {tr.languageId}
                            </span>
                          ))
                        ) : (
                          <span className="text-xs text-stone-400">—</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1.5">
                        {canManageTranslations && (
                          <button
                            type="button"
                            onClick={() => setTranslationTarget(cat)}
                            title={t('translations.buttonTitle')}
                            className="rounded-lg p-1.5 text-stone-500 hover:bg-orange-50 hover:text-orange-600"
                          >
                            <Globe className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEdit(cat)}
                          className="rounded-lg p-1.5 text-stone-500 hover:bg-orange-50 hover:text-orange-600"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(cat)}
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

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl border border-stone-200 bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-stone-100 pb-3">
              <h2 className="text-base font-extrabold text-stone-900">
                {editing ? `Sửa danh mục #${editing.id}` : 'Thêm danh mục'}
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
                  Tên danh mục *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 text-sm focus:border-orange-500 focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  URL hình ảnh (tùy chọn)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="url"
                    value={logo}
                    onChange={(e) => setLogo(e.target.value)}
                    placeholder="https://example.com/category.png"
                    className="h-10 flex-1 rounded-xl border border-stone-200 bg-stone-50 px-3.5 text-sm focus:border-orange-500 focus:bg-white focus:outline-none"
                  />
                  <ImageUploadButton
                    compact
                    onUploaded={([url]) => {
                      if (url) setLogo(url)
                    }}
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  Danh mục cha
                </label>
                <select
                  value={parentId}
                  onChange={(e) => setParentId(e.target.value)}
                  className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 text-sm focus:border-orange-500 focus:bg-white focus:outline-none"
                >
                  <option value="">Không có (danh mục gốc)</option>
                  {categories
                    .filter((c) => !editing || c.id !== editing.id)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} (#{c.id})
                      </option>
                    ))}
                </select>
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

      {translationTarget && (
        <TranslationsModal
          entityType="category"
          entityId={translationTarget.id}
          entityName={translationTarget.name}
          onClose={() => setTranslationTarget(null)}
          onChanged={() => void fetchCategories()}
        />
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-3xl border border-stone-200 bg-white p-6 shadow-2xl">
            <h3 className="text-base font-extrabold text-stone-900">Xác nhận xóa</h3>
            <p className="mt-2 text-sm text-stone-600">
              Xóa danh mục <strong>{deleteTarget.name}</strong>?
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

