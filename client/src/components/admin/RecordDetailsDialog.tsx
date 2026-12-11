import { useEffect, useId, useRef, useState } from 'react'
import { Loader2, X } from 'lucide-react'
import { formatDate, getApiErrorMessage } from '../../lib/format'
import http from '../../lib/http'
import { useI18n, type TranslationKey } from '../../lib/i18n'

interface AuditedRecord {
  id: number | string
  createdAt: string
  updatedAt: string
  createdById?: number | null
  updatedById?: number | null
}

interface RecordDetailsDialogProps<T extends AuditedRecord> {
  endpoint: string
  title: TranslationKey
  fields: (record: T) => Array<[TranslationKey, string]>
  onClose: () => void
}

export default function RecordDetailsDialog<T extends AuditedRecord>({ endpoint, title, fields, onClose }: RecordDetailsDialogProps<T>) {
  const { lang, t } = useI18n()
  const headingId = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const [record, setRecord] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal()
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    setRecord(null)
    setError(null)
    http.get<T>(endpoint, { signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setRecord(data) })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) setError(getApiErrorMessage(err, t('admin.detailLoadFailed'), lang))
      })
    return () => controller.abort()
  }, [endpoint, revision, lang, t])

  const close = () => {
    dialog.current?.close()
    onClose()
  }

  const detailRows: Array<[TranslationKey, string]> = record ? [
    ['admin.detailId', String(record.id)],
    ...fields(record),
    ['admin.detailCreatedAt', formatDate(record.createdAt, true, lang)],
    ['admin.detailUpdatedAt', formatDate(record.updatedAt, true, lang)],
    ['admin.detailCreatedBy', record.createdById == null ? '—' : `#${record.createdById}`],
    ['admin.detailUpdatedBy', record.updatedById == null ? '—' : `#${record.updatedById}`]
  ] : []

  return (
    <dialog
      ref={dialog}
      aria-labelledby={headingId}
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
      className="m-auto max-h-[85vh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-3xl border border-stone-200 bg-white p-5 shadow-2xl backdrop:bg-black/45 sm:p-6"
    >
      <header className="mb-4 flex items-center justify-between gap-3 border-b border-stone-100 pb-3">
        <h2 id={headingId} className="text-lg font-extrabold text-stone-900">{t(title)}</h2>
        <button type="button" onClick={close} aria-label={t('common.close')} className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100">
          <X className="h-5 w-5" />
        </button>
      </header>
      {error ? (
        <div className="space-y-3">
          <p role="alert" className="text-sm text-red-700">{error}</p>
          <button type="button" onClick={() => setRevision((value) => value + 1)} className="rounded-lg border border-stone-200 px-3 py-2 text-xs font-semibold hover:bg-stone-50">
            {t('common.retry')}
          </button>
        </div>
      ) : !record ? (
        <p role="status" className="flex items-center gap-2 py-6 text-sm text-stone-600">
          <Loader2 className="h-5 w-5 animate-spin text-orange-600" /> {t('common.loading')}
        </p>
      ) : (
        <dl className="divide-y divide-stone-100">
          {detailRows.map(([label, value]) => (
            <div key={label} className="grid gap-1 py-2.5 sm:grid-cols-[8rem_minmax(0,1fr)] sm:gap-3">
              <dt className="text-xs font-semibold text-stone-500">{t(label)}</dt>
              <dd className="whitespace-pre-wrap wrap-break-word text-sm font-medium text-stone-900">{value || '—'}</dd>
            </div>
          ))}
        </dl>
      )}
    </dialog>
  )
}
