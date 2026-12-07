import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react'
import { Link } from 'react-router'
import {
  CheckCircle2,
  CloudUpload,
  Copy,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  Lock,
  Trash2,
  Upload,
  X
} from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { getApiErrorMessage } from '../lib/format'
import { useI18n } from '../lib/i18n'
import {
  formatFileSize,
  MAX_DIRECT_UPLOAD_FILES,
  uploadDirectImages,
  uploadPresignedImage,
  validateImageFile
} from '../lib/mediaUpload'

type UploadMode = 'presigned' | 'direct'

interface UploadedRecord {
  id: number
  filename: string
  mode: UploadMode
  url: string
  presignedUrl?: string
  uploadedAt: string
}

interface FileWithPreview {
  id: string
  file: File
  previewUrl: string
}

export default function UploadPage({ embedded = false }: { embedded?: boolean }) {
  const { isAuthenticated } = useAuth()
  const { lang, t } = useI18n()
  const toast = useToast()
  const inputRef = useRef<HTMLInputElement>(null)

  const [mode, setMode] = useState<UploadMode>('presigned')
  const [selectedFiles, setSelectedFiles] = useState<FileWithPreview[]>([])
  const [isDragging, setIsDragging] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [progressText, setProgressText] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [latestBatch, setLatestBatch] = useState<UploadedRecord[]>([])
  const [history, setHistory] = useState<UploadedRecord[]>([])

  const selectedFilesRef = useRef<FileWithPreview[]>([])
  useEffect(() => {
    selectedFilesRef.current = selectedFiles
  }, [selectedFiles])

  useEffect(() => {
    return () => {
      for (const item of selectedFilesRef.current) {
        URL.revokeObjectURL(item.previewUrl)
      }
    }
  }, [])

  const totalSelectedSize = useMemo(
    () => selectedFiles.reduce((sum, item) => sum + item.file.size, 0),
    [selectedFiles]
  )

  const addFiles = (candidates: File[]) => {
    setError(null)
    if (candidates.length === 0) return

    const valid: File[] = []
    let skipped = 0
    for (const file of candidates) {
      const reason = validateImageFile(file)
      if (reason) {
        skipped++
      } else {
        valid.push(file)
      }
    }

    if (skipped > 0) {
      const msg = t('upload.skippedInvalid', { count: skipped })
      setError(msg)
      toast.warning(msg)
    }

    if (valid.length === 0) return

    setSelectedFiles((prev) => {
      const remaining = MAX_DIRECT_UPLOAD_FILES - prev.length
      if (remaining <= 0) {
        toast.warning(t('upload.maxFilesExceeded', { max: MAX_DIRECT_UPLOAD_FILES }))
        return prev
      }
      const slice = valid.slice(0, remaining)
      if (valid.length > remaining) {
        toast.warning(t('upload.maxFilesExceeded', { max: MAX_DIRECT_UPLOAD_FILES }))
      }
      const nextEntries: FileWithPreview[] = slice.map((file, idx) => ({
        id: `${Date.now()}-${idx}-${file.name}-${file.size}`,
        file,
        previewUrl: URL.createObjectURL(file)
      }))
      return [...prev, ...nextEntries]
    })
  }

  const removeFile = (id: string) => {
    setSelectedFiles((prev) => {
      const target = prev.find((f) => f.id === id)
      if (target) URL.revokeObjectURL(target.previewUrl)
      return prev.filter((f) => f.id !== id)
    })
  }

  const clearAllSelected = () => {
    for (const item of selectedFiles) {
      URL.revokeObjectURL(item.previewUrl)
    }
    setSelectedFiles([])
    setError(null)
    if (inputRef.current) inputRef.current.value = ''
  }

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragging(false)
    addFiles(Array.from(e.dataTransfer.files ?? []))
  }

  const handleUpload = async () => {
    if (selectedFiles.length === 0) {
      toast.warning(t('upload.pickFileFirst'))
      return
    }
    if (!isAuthenticated) {
      toast.info(t('upload.loginRequiredToast'))
      return
    }

    setIsUploading(true)
    setError(null)
    setProgressText(null)
    const locale = lang === 'en' ? 'en-US' : 'vi-VN'

    try {
      const files = selectedFiles.map((item) => item.file)
      const records: UploadedRecord[] = []

      if (mode === 'direct') {
        const uploaded = await uploadDirectImages(files)
        uploaded.forEach((item, idx) => {
          if (!item.url) return
          records.push({
            id: Date.now() + idx,
            filename: item.filename,
            mode: 'direct',
            url: item.url,
            uploadedAt: new Date().toLocaleTimeString(locale)
          })
        })
      } else {
        let failedCount = 0
        for (let i = 0; i < files.length; i++) {
          const file = files[i]
          setProgressText(`${i + 1}/${files.length}`)
          try {
            const uploaded = await uploadPresignedImage(file)
            records.push({
              id: Date.now() + i,
              filename: uploaded.filename,
              mode: 'presigned',
              url: uploaded.url,
              presignedUrl: uploaded.presignedUrl,
              uploadedAt: new Date().toLocaleTimeString(locale)
            })
          } catch {
            failedCount++
          }
        }
        if (failedCount > 0) {
          const partialMsg = t('upload.partialError', {
            ok: records.length,
            total: files.length,
            failed: failedCount
          })
          setError(partialMsg)
          if (records.length === 0) {
            toast.error(partialMsg)
            return
          }
          toast.warning(partialMsg)
        }
      }

      if (records.length > 0) {
        setLatestBatch(records)
        setHistory((prev) => [...records, ...prev])
        toast.success(t('upload.success'))
        clearAllSelected()
      }
    } catch (err) {
      const msg = getApiErrorMessage(err, t('upload.failed'), lang)
      setError(msg)
      toast.error(msg)
    } finally {
      setIsUploading(false)
      setProgressText(null)
    }
  }

  const copyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value)
      toast.success(t('common.copiedLabel', { label }))
    } catch {
      toast.error(t('common.copyFailed'))
    }
  }

  const copyAllLatestUrls = async () => {
    if (latestBatch.length === 0) return
    const text = latestBatch.map((item) => item.url).join('\n')
    try {
      await navigator.clipboard.writeText(text)
      toast.success(t('upload.copiedAllUrls', { count: latestBatch.length }))
    } catch {
      toast.error(t('common.copyFailed'))
    }
  }

  return (
    <div className={embedded ? 'max-w-4xl space-y-6' : 'mx-auto max-w-3xl space-y-6'}>
      {!embedded && (
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-extrabold tracking-tight text-stone-900">
            <CloudUpload className="h-6 w-6 text-orange-600" />
            {t('upload.title')}
          </h1>
          <p className="mt-1 text-sm text-stone-500">{t('upload.subtitle')}</p>
        </div>
      )}

      {/* Mode toggle */}
      <div className="grid grid-cols-1 gap-2 rounded-2xl border border-stone-200/80 bg-white p-2 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => setMode('presigned')}
          className={`flex flex-col items-start rounded-xl px-4 py-3 text-left transition ${
            mode === 'presigned'
              ? 'bg-orange-600 text-white shadow-xs'
              : 'bg-stone-50 text-stone-700 hover:bg-stone-100'
          }`}
        >
          <span className="flex items-center gap-1.5 text-sm font-bold">
            {t('upload.presignedTitle')}
            {!isAuthenticated && <Lock className="h-3.5 w-3.5 opacity-80" />}
          </span>
          <span className={`text-xs ${mode === 'presigned' ? 'text-orange-100' : 'text-stone-500'}`}>
            {t('upload.presignedDesc')}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setMode('direct')}
          className={`flex flex-col items-start rounded-xl px-4 py-3 text-left transition ${
            mode === 'direct'
              ? 'bg-orange-600 text-white shadow-xs'
              : 'bg-stone-50 text-stone-700 hover:bg-stone-100'
          }`}
        >
          <span className="flex items-center gap-1.5 text-sm font-bold">
            {t('upload.directTitle')}
            {!isAuthenticated && <Lock className="h-3.5 w-3.5 opacity-80" />}
          </span>
          <span className={`text-xs ${mode === 'direct' ? 'text-orange-100' : 'text-stone-500'}`}>
            {t('upload.directDesc')}
          </span>
        </button>
      </div>

      {/* Main Upload Card */}
      <section className="space-y-5 rounded-3xl border border-stone-200/80 bg-white p-6">
        {!isAuthenticated && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-stone-50 p-4 text-sm text-stone-700 ring-1 ring-stone-200">
            <span className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-orange-600" />
              {t('upload.loginPrompt')}
            </span>
            <Link
              to="/login?redirect=%2Fupload"
              className="rounded-xl bg-orange-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-orange-700"
            >
              {t('nav.login')}
            </Link>
          </div>
        )}

        {/* Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault()
            setIsDragging(true)
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={onDrop}
          onClick={() => inputRef.current?.click()}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-9 text-center transition ${
            isDragging
              ? 'border-orange-500 bg-orange-50/70'
              : 'border-stone-300 bg-stone-50/60 hover:border-orange-400 hover:bg-orange-50/30'
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              addFiles(Array.from(e.target.files ?? []))
              if (inputRef.current) inputRef.current.value = ''
            }}
            className="hidden"
          />

          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-orange-600 shadow-xs ring-1 ring-stone-200">
            <ImageIcon className="h-7 w-7" />
          </div>
          <p className="mt-4 text-sm font-semibold text-stone-800">
            {t('upload.dropTitle')}{' '}
            <span className="text-orange-600">{t('upload.dropPick')}</span>
          </p>
          <p className="mt-1 text-xs text-stone-400">
            {t('upload.multiHint', { max: MAX_DIRECT_UPLOAD_FILES })}
          </p>
        </div>

        {/* Selected Files Preview Grid */}
        {selectedFiles.length > 0 && (
          <div className="space-y-3 rounded-2xl border border-stone-200/80 bg-stone-50/60 p-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-stone-700">
                {t('upload.selectedCount', {
                  count: selectedFiles.length,
                  size: formatFileSize(totalSelectedSize)
                })}
              </span>
              <span className="text-stone-400">{t('upload.dropChange')}</span>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {selectedFiles.map((item) => (
                <div
                  key={item.id}
                  className="group relative overflow-hidden rounded-xl border border-stone-200 bg-white p-1.5"
                >
                  <img
                    src={item.previewUrl}
                    alt={item.file.name}
                    className="aspect-square w-full rounded-lg object-cover"
                  />
                  <button
                    type="button"
                    disabled={isUploading}
                    onClick={() => removeFile(item.id)}
                    aria-label={t('common.delete')}
                    className="absolute right-2.5 top-2.5 rounded-full bg-black/65 p-1 text-white opacity-90 transition hover:bg-red-600"
                  >
                    <X className="h-3 w-3" />
                  </button>
                  <p className="mt-1 truncate px-1 text-[11px] font-medium text-stone-700">
                    {item.file.name}
                  </p>
                  <p className="px-1 text-[10px] text-stone-400">
                    {formatFileSize(item.file.size)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={selectedFiles.length === 0 || isUploading || !isAuthenticated}
            onClick={() => void handleUpload()}
            className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-orange-600 px-5 text-sm font-bold text-white shadow-sm transition hover:bg-orange-700 disabled:opacity-50"
          >
            {isUploading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {t('upload.uploading')}
                {progressText ? ` (${progressText})` : ''}
              </>
            ) : (
              <>
                <Upload className="h-4 w-4" />
                {selectedFiles.length > 1
                  ? t('upload.uploadManyBtn', { count: selectedFiles.length })
                  : t('upload.uploadBtn')}
              </>
            )}
          </button>

          {selectedFiles.length > 0 && (
            <button
              type="button"
              disabled={isUploading}
              onClick={clearAllSelected}
              className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-4 text-sm font-semibold text-stone-600 hover:bg-stone-50"
            >
              <Trash2 className="h-4 w-4" />
              {t('upload.clearFile')}
            </button>
          )}
        </div>

        {/* Latest upload result */}
        {latestBatch.length > 0 && (
          <div className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-emerald-800">
                <CheckCircle2 className="h-4.5 w-4.5" />
                {latestBatch.length === 1
                  ? t('upload.latestResult', { filename: latestBatch[0].filename })
                  : t('upload.latestManyResult', { count: latestBatch.length })}
              </div>
              {latestBatch.length > 1 && (
                <button
                  type="button"
                  onClick={() => void copyAllLatestUrls()}
                  className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200 hover:bg-emerald-50"
                >
                  <Copy className="h-3.5 w-3.5" />
                  {t('upload.copyAllUrls')}
                </button>
              )}
            </div>

            <div className="space-y-2.5">
              {latestBatch.map((record) => (
                <div key={record.id} className="space-y-1.5 rounded-xl bg-white/80 p-3 ring-1 ring-emerald-100">
                  <div className="flex items-center justify-between text-xs">
                    <span className="truncate font-semibold text-stone-800">{record.filename}</span>
                    <span className="text-[10px] font-medium text-stone-400">{record.uploadedAt}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={record.url}
                      className="h-9 flex-1 rounded-lg bg-white px-3 font-mono text-xs text-stone-800 ring-1 ring-emerald-200"
                    />
                    <button
                      type="button"
                      onClick={() => void copyText(record.url, 'URL')}
                      className="inline-flex h-9 items-center gap-1 rounded-lg bg-white px-3 text-xs font-semibold text-stone-700 ring-1 ring-stone-200 hover:bg-stone-50"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      {t('common.copy')}
                    </button>
                    <a
                      href={record.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-white text-stone-600 ring-1 ring-stone-200 hover:text-orange-600"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                  {record.presignedUrl && (
                    <div className="pt-1">
                      <span className="text-[11px] font-medium text-stone-500">
                        {t('upload.tempPresigned')}
                      </span>
                      <div className="mt-1 flex items-center gap-2">
                        <input
                          type="text"
                          readOnly
                          value={record.presignedUrl}
                          className="h-8 flex-1 rounded-lg bg-white px-3 font-mono text-[11px] text-stone-600 ring-1 ring-emerald-200"
                        />
                        <button
                          type="button"
                          onClick={() => void copyText(record.presignedUrl!, 'Presigned URL')}
                          className="inline-flex h-8 items-center gap-1 rounded-lg bg-white px-2.5 text-xs font-semibold text-stone-700 ring-1 ring-stone-200 hover:bg-stone-50"
                        >
                          <Copy className="h-3 w-3" />
                          {t('common.copy')}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Session Upload History */}
      {history.length > 0 && (
        <section className="rounded-3xl border border-stone-200/80 bg-white p-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-stone-900">
              {t('upload.historyTitle', { count: history.length })}
            </h2>
            <button
              type="button"
              onClick={() => setHistory([])}
              className="text-xs font-medium text-stone-400 hover:text-red-600"
            >
              {t('upload.clearHistory')}
            </button>
          </div>
          <div className="divide-y divide-stone-100">
            {history.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-stone-800">{item.filename}</p>
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noreferrer"
                    className="block truncate font-mono text-[11px] text-orange-600 hover:underline"
                  >
                    {item.url}
                  </a>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-medium text-stone-500">
                    {item.mode === 'presigned' ? 'S3' : 'Direct'} · {item.uploadedAt}
                  </span>
                  <button
                    type="button"
                    onClick={() => void copyText(item.url, 'URL')}
                    className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
