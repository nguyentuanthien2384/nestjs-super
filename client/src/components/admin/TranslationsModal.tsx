import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { CheckCircle2, Eye, Globe, Loader2, Pencil, Plus, Trash2, X } from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import { invalidateCatalogCache } from '../../lib/catalogCache'
import { getApiErrorMessage } from '../../lib/format'
import http from '../../lib/http'
import { useI18n } from '../../lib/i18n'
import type { GetLanguagesRes, Language } from '../../types/api'
import RecordDetailsDialog from './RecordDetailsDialog'

export type TranslationEntityType = 'brand' | 'category' | 'product'

interface TranslationRecord {
  id: number
  languageId: string
  name: string
  description: string
  createdAt: string
  updatedAt: string
  createdById: number | null
  updatedById: number | null
}

interface TranslationsModalProps {
  entityType: TranslationEntityType
  entityId: number
  entityName: string
  onClose: () => void
  onChanged: () => void
}

const ENTITY_CONFIG: Record<
  TranslationEntityType,
  {
    getDetailUrl: (id: number) => string
    translationBase: string
    idKey: 'brandId' | 'categoryId' | 'productId'
    paramName: string
    field: 'brandTranslations' | 'categoryTranslations' | 'productTranslations'
  }
> = {
  brand: {
    getDetailUrl: (id) => `/brands/${id}`,
    translationBase: '/brand-translations',
    idKey: 'brandId',
    paramName: ':brandTranslationId',
    field: 'brandTranslations'
  },
  category: {
    getDetailUrl: (id) => `/categories/${id}`,
    translationBase: '/category-translations',
    idKey: 'categoryId',
    paramName: ':categoryTranslationId',
    field: 'categoryTranslations'
  },
  product: {
    getDetailUrl: (id) => `/manage-product/products/${id}`,
    translationBase: '/product-translations',
    idKey: 'productId',
    paramName: ':productTranslationId',
    field: 'productTranslations'
  }
}

const FALLBACK_LANGUAGES: Array<{ id: string; name: string }> = [
  { id: 'vi', name: 'Tiếng Việt' },
  { id: 'en', name: 'English' }
]

const CUSTOM_LANG_SENTINEL = '__custom__'

export default function TranslationsModal({
  entityType,
  entityId,
  entityName,
  onClose,
  onChanged
}: TranslationsModalProps) {
  const { user } = useAuth()
  const { lang, t } = useI18n()
  const toast = useToast()
  const config = ENTITY_CONFIG[entityType]

  const permissions = user?.role.permissions ?? []
  const isAdmin = user?.role.name === 'ADMIN'
  const canView = permissions.some(
    (p) => p.method === 'GET' && p.path === `${config.translationBase}/${config.paramName}`
  )

  const canCreate =
    isAdmin || permissions.some((p) => p.method === 'POST' && p.path === config.translationBase)
  const canUpdate =
    isAdmin ||
    permissions.some(
      (p) => p.method === 'PUT' && p.path === `${config.translationBase}/${config.paramName}`
    )
  const canDelete =
    isAdmin ||
    permissions.some(
      (p) => p.method === 'DELETE' && p.path === `${config.translationBase}/${config.paramName}`
    )
  const canReadLanguages =
    isAdmin || permissions.some((p) => p.method === 'GET' && p.path === '/languages')

  const [translations, setTranslations] = useState<TranslationRecord[]>([])
  const [languages, setLanguages] = useState<Array<{ id: string; name: string }>>(FALLBACK_LANGUAGES)
  const [isLoading, setIsLoading] = useState(true)
  const [detailsId, setDetailsId] = useState<number | null>(null)

  // Form state
  const [editing, setEditing] = useState<TranslationRecord | null>(null)
  const [selectedLang, setSelectedLang] = useState('en')
  const [customLang, setCustomLang] = useState('')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState<number | null>(null)

  const loadTranslations = useCallback(async () => {
    setIsLoading(true)
    try {
      const res = await http.get<Record<string, unknown>>(config.getDetailUrl(entityId), {
        params: { lang: 'all' }
      })
      const rawList = res.data[config.field]
      const list = Array.isArray(rawList) ? (rawList as TranslationRecord[]) : []
      setTranslations(list)
    } catch (err) {
      toast.error(getApiErrorMessage(err, t('translations.loadFailed'), lang))
    } finally {
      setIsLoading(false)
    }
  }, [config, entityId, lang, t, toast])

  useEffect(() => {
    void loadTranslations()
  }, [loadTranslations])

  useEffect(() => {
    if (!canReadLanguages) {
      setLanguages(FALLBACK_LANGUAGES)
      return
    }
    let active = true
    http
      .get<GetLanguagesRes>('/languages')
      .then((res) => {
        if (!active) return
        if (res.data.data.length > 0) {
          setLanguages(res.data.data.map((l: Language) => ({ id: l.id, name: l.name })))
        }
      })
      .catch(() => {
        if (active) setLanguages(FALLBACK_LANGUAGES)
      })
    return () => {
      active = false
    }
  }, [canReadLanguages])

  const languageOptions = useMemo(() => {
    const map = new Map<string, string>()
    for (const item of languages) {
      map.set(item.id, item.name)
    }
    for (const tr of translations) {
      if (!map.has(tr.languageId)) {
        map.set(tr.languageId, tr.languageId)
      }
    }
    return Array.from(map.entries()).map(([id, label]) => ({ id, name: label }))
  }, [languages, translations])

  const startCreate = () => {
    setEditing(null)
    const used = new Set(translations.map((tr) => tr.languageId))
    const firstUnused = languageOptions.find((opt) => !used.has(opt.id))
    setSelectedLang(firstUnused?.id ?? languageOptions[0]?.id ?? 'en')
    setCustomLang('')
    setName('')
    setDescription('')
  }

  const startEdit = (tr: TranslationRecord) => {
    setEditing(tr)
    if (languageOptions.some((opt) => opt.id === tr.languageId)) {
      setSelectedLang(tr.languageId)
      setCustomLang('')
    } else {
      setSelectedLang(CUSTOM_LANG_SENTINEL)
      setCustomLang(tr.languageId)
    }
    setName(tr.name)
    setDescription(tr.description ?? '')
  }

  const resolvedLanguageId =
    selectedLang === CUSTOM_LANG_SENTINEL ? customLang.trim() : selectedLang

  const canSubmitForm = editing ? canUpdate : canCreate

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!canSubmitForm) return

    const cleanLang = resolvedLanguageId.trim()
    const cleanName = name.trim()
    if (!cleanLang) {
      toast.warning(t('translations.languageRequired'))
      return
    }
    if (!cleanName) {
      toast.warning(t('translations.nameRequired'))
      return
    }

    const payload = {
      [config.idKey]: entityId,
      languageId: cleanLang,
      name: cleanName,
      description: description.trim()
    }

    setSaving(true)
    try {
      if (editing) {
        await http.put(`${config.translationBase}/${editing.id}`, payload)
        toast.success(t('translations.updated'))
      } else {
        await http.post(config.translationBase, payload)
        toast.success(t('translations.created'))
      }
      invalidateCatalogCache()
      onChanged()
      startCreate()
      await loadTranslations()
    } catch (err) {
      toast.error(getApiErrorMessage(err, t('translations.saveFailed'), lang))
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (tr: TranslationRecord) => {
    if (!canDelete) return
    if (!window.confirm(t('translations.deleteConfirm', { lang: tr.languageId }))) {
      return
    }
    setDeletingId(tr.id)
    try {
      await http.delete(`${config.translationBase}/${tr.id}`)
      toast.success(t('translations.deleted'))
      if (editing?.id === tr.id) {
        startCreate()
      }
      invalidateCatalogCache()
      onChanged()
      await loadTranslations()
    } catch (err) {
      toast.error(getApiErrorMessage(err, t('translations.deleteFailed'), lang))
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-stone-200 bg-white p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-stone-100 pb-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-extrabold text-stone-900">
              <Globe className="h-5 w-5 text-orange-600" />
              {t('translations.modalTitle', { name: entityName })}
            </h2>
            <p className="mt-0.5 text-xs text-stone-500">
              {t('translations.existingCount', { count: translations.length })}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="rounded-lg p-1 text-stone-400 hover:bg-stone-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Existing translations list */}
        <div className="space-y-3">
          {isLoading ? (
            <div className="flex min-h-28 items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-orange-600" />
            </div>
          ) : translations.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone-200 bg-stone-50/70 px-4 py-6 text-center text-xs text-stone-500">
              {t('translations.empty')}
            </div>
          ) : (
            <div className="divide-y divide-stone-100 rounded-2xl border border-stone-200">
              {translations.map((tr) => (
                <div
                  key={tr.id}
                  className="flex flex-col justify-between gap-3 p-3.5 sm:flex-row sm:items-start"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex rounded-md bg-orange-50 px-2 py-0.5 font-mono text-[11px] font-bold text-orange-700 ring-1 ring-orange-600/15">
                        {tr.languageId}
                      </span>
                      <span className="truncate text-sm font-bold text-stone-900">{tr.name}</span>
                    </div>
                    {tr.description && (
                      <p className="line-clamp-2 whitespace-pre-line text-xs text-stone-600">
                        {tr.description}
                      </p>
                    )}
                  </div>

                  {(canView || canUpdate || canDelete) && (
                    <div className="flex shrink-0 items-center gap-1.5">
                      {canView && (
                        <button type="button" onClick={() => setDetailsId(tr.id)} aria-label={t('admin.translationDetail')} title={t('admin.translationDetail')} className="rounded-lg p-1.5 text-stone-500 hover:bg-orange-50 hover:text-orange-600">
                          <Eye className="h-4 w-4" />
                        </button>
                      )}
                      {canUpdate && (
                        <button
                          type="button"
                          onClick={() => startEdit(tr)}
                          title={t('common.edit')}
                          className="rounded-lg p-1.5 text-stone-500 hover:bg-orange-50 hover:text-orange-600"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          disabled={deletingId === tr.id}
                          onClick={() => void handleDelete(tr)}
                          title={t('common.delete')}
                          className="rounded-lg p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                        >
                          {deletingId === tr.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Trash2 className="h-4 w-4" />
                          )}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Create / Edit form */}
        {canCreate || (editing && canUpdate) ? (
          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="mt-5 space-y-3.5 rounded-2xl border border-stone-200 bg-stone-50/70 p-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-700">
                {editing
                  ? t('translations.editTitle', { lang: editing.languageId })
                  : t('translations.addNew')}
              </h3>
              {editing && (
                <button
                  type="button"
                  onClick={startCreate}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-orange-600 hover:underline"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t('translations.addNew')}
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  {t('translations.languageLabel')} *
                </label>
                <select
                  value={selectedLang}
                  onChange={(e) => setSelectedLang(e.target.value)}
                  className="h-9 w-full rounded-xl border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-800 focus:border-orange-500 focus:outline-none"
                >
                  {languageOptions.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.id} — {opt.name}
                    </option>
                  ))}
                  <option value={CUSTOM_LANG_SENTINEL}>{t('translations.customLanguageOption')}</option>
                </select>
                {!canReadLanguages && (
                  <p className="mt-1 text-[10px] text-stone-400">{t('translations.noLangListHint')}</p>
                )}
              </div>

              {selectedLang === CUSTOM_LANG_SENTINEL && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600">
                    {t('translations.languageLabel')} (ID) *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={10}
                    value={customLang}
                    onChange={(e) => setCustomLang(e.target.value)}
                    placeholder={t('translations.customLanguagePlaceholder')}
                    className="h-9 w-full rounded-xl border border-stone-200 bg-white px-3 font-mono text-xs focus:border-orange-500 focus:outline-none"
                  />
                </div>
              )}

              <div className={selectedLang === CUSTOM_LANG_SENTINEL ? 'sm:col-span-2' : ''}>
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  {t('translations.nameLabel', { lang: resolvedLanguageId || '...' })} *
                </label>
                <input
                  type="text"
                  required
                  maxLength={500}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-9 w-full rounded-xl border border-stone-200 bg-white px-3 text-xs focus:border-orange-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-600">
                {t('translations.descriptionLabel')}
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xl border border-stone-200 bg-white p-3 text-xs focus:border-orange-500 focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2">
              {editing && (
                <button
                  type="button"
                  onClick={startCreate}
                  className="h-9 rounded-xl border border-stone-200 bg-white px-3.5 text-xs font-semibold text-stone-600 hover:bg-stone-50"
                >
                  {t('common.cancel')}
                </button>
              )}
              <button
                type="submit"
                disabled={saving || !canSubmitForm}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-orange-600 px-4 text-xs font-bold text-white hover:bg-orange-700 disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
                {editing ? t('translations.save') : t('translations.create')}
              </button>
            </div>
          </form>
        ) : (
          <p className="mt-4 rounded-xl bg-stone-50 px-3.5 py-2.5 text-xs text-stone-500">
            {t('translations.noPermission')}
          </p>
        )}
        {detailsId !== null && canView && (
          <RecordDetailsDialog<TranslationRecord>
            endpoint={`${config.translationBase}/${detailsId}`}
            title="admin.translationDetail"
            fields={(record) => [
              ['translations.languageLabel', record.languageId], ['admin.detailName', record.name],
              ['translations.descriptionLabel', record.description]
            ]}
            onClose={() => setDetailsId(null)}
          />
        )}
      </div>
    </div>
  )
}

