import { useEffect, useRef, useState, type DragEvent } from 'react'
import { Link } from 'react-router'
import axios from 'axios'
import {
  CheckCircle2,
  CloudUpload,
  Copy,
  ExternalLink,
  Image as ImageIcon,
  Info,
  Loader2,
  Lock,
  Trash2,
  Upload
} from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { getApiErrorMessage } from '../lib/format'
import http from '../lib/http'
import type { DirectUploadRes, PresignedUploadRes } from '../types/api'

type UploadMode = 'presigned' | 'direct'

interface UploadedRecord {
  id: number
  filename: string
  mode: UploadMode
  url: string
  presignedUrl?: string
  uploadedAt: string
}

const MAX_BYTES = 1 * 1024 * 1024 // 1MB matches backend validation
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp']

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export default function UploadPage() {
  const { isAuthenticated } = useAuth()
  const toast = useToast()
  const inputRef = useRef<HTMLInputElement>(null)

  const [mode, setMode] = useState<UploadMode>('presigned')
  const [file, setFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [latest, setLatest] = useState<UploadedRecord | null>(null)
  const [history, setHistory] = useState<UploadedRecord[]>([])

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null)
      return
    }
    const objectUrl = URL.createObjectURL(file)
    setPreviewUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [file])

  const pickFile = (candidate: File | undefined | null) => {
    setError(null)
    if (!candidate) return
    if (!ACCEPTED_TYPES.includes(candidate.type)) {
      setError('Chỉ hỗ trợ định dạng ảnh JPG, PNG hoặc WebP.')
      return
    }
    if (candidate.size > MAX_BYTES) {
      setError(`Kích thước file (${formatSize(candidate.size)}) vượt quá giới hạn 1 MB của server.`)
      return
    }
    setFile(candidate)
  }

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragging(false)
    pickFile(e.dataTransfer.files?.[0])
  }

  const handleUpload = async () => {
    if (!file) {
      toast.warning('Vui lòng chọn một file ảnh trước.')
      return
    }
    if (mode === 'direct' && !isAuthenticated) {
      toast.info('Chế độ Upload trực tiếp yêu cầu đăng nhập.')
      return
    }

    setIsUploading(true)
    setError(null)
    try {
      let record: UploadedRecord
      if (mode === 'presigned') {
        const res = await http.post<PresignedUploadRes>('/media/images/upload/presigned-url', {
          filename: file.name,
          filesize: file.size
        })
        await axios.put(res.data.presignedUrl, file, {
          headers: { 'Content-Type': file.type }
        })
        record = {
          id: Date.now(),
          filename: file.name,
          mode: 'presigned',
          url: res.data.url,
          presignedUrl: res.data.presignedUrl,
          uploadedAt: new Date().toLocaleTimeString('vi-VN')
        }
      } else {
        const formData = new FormData()
        formData.append('files', file)
        const res = await http.post<DirectUploadRes>('/media/images/upload', formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        })
        const uploadedUrl = res.data.data[0]?.url ?? ''
        record = {
          id: Date.now(),
          filename: file.name,
          mode: 'direct',
          url: uploadedUrl,
          uploadedAt: new Date().toLocaleTimeString('vi-VN')
        }
      }

      setLatest(record)
      setHistory((prev) => [record, ...prev])
      toast.success('Upload ảnh thành công!')
    } catch (err) {
      const msg = getApiErrorMessage(
        err,
        'Upload thất bại. Kiểm tra lại cấu hình S3 và CORS trong ecom/.env.'
      )
      setError(msg)
      toast.error(msg)
    } finally {
      setIsUploading(false)
    }
  }

  const copyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value)
      toast.success(`Đã sao chép ${label}.`)
    } catch {
      toast.error('Không thể sao chép tự động.')
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="flex items-center gap-2.5 text-2xl font-extrabold tracking-tight text-stone-900">
          <CloudUpload className="h-6 w-6 text-orange-600" />
          Upload hình ảnh
        </h1>
        <p className="mt-1 text-sm text-stone-500">
          Hỗ trợ JPG, PNG, WebP (tối đa 1 MB) qua Presigned URL hoặc Multipart trực tiếp tới backend.
        </p>
      </div>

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
          <span className="text-sm font-bold">Presigned URL (S3)</span>
          <span className={`text-xs ${mode === 'presigned' ? 'text-orange-100' : 'text-stone-500'}`}>
            Công khai · POST /media/images/upload/presigned-url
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
            Upload trực tiếp (Multipart)
            {!isAuthenticated && <Lock className="h-3.5 w-3.5 opacity-80" />}
          </span>
          <span className={`text-xs ${mode === 'direct' ? 'text-orange-100' : 'text-stone-500'}`}>
            Cần đăng nhập · POST /media/images/upload
          </span>
        </button>
      </div>

      {/* S3 info note */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200/80 bg-amber-50/70 px-4 py-3 text-xs leading-relaxed text-amber-900">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        <p>
          Cả 2 chế độ đều đẩy file lên S3 theo biến <code className="font-mono font-semibold">S3_*</code>{' '}
          trong <code className="font-mono font-semibold">ecom/.env</code>. Nếu key mẫu từ khóa học
          hết hạn hoặc chưa bật CORS trên bucket, bước upload sẽ báo lỗi.
        </p>
      </div>

      {/* Main Upload Card */}
      <section className="space-y-5 rounded-3xl border border-stone-200/80 bg-white p-6">
        {mode === 'direct' && !isAuthenticated && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-stone-50 p-4 text-sm text-stone-700 ring-1 ring-stone-200">
            <span className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-orange-600" />
              Bạn cần đăng nhập để sử dụng chế độ Upload trực tiếp.
            </span>
            <Link
              to="/login?redirect=%2Fupload"
              className="rounded-xl bg-orange-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-orange-700"
            >
              Đăng nhập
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
          className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition ${
            isDragging
              ? 'border-orange-500 bg-orange-50/70'
              : 'border-stone-300 bg-stone-50/60 hover:border-orange-400 hover:bg-orange-50/30'
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => pickFile(e.target.files?.[0])}
            className="hidden"
          />

          {previewUrl && file ? (
            <div className="flex flex-col items-center gap-3">
              <img
                src={previewUrl}
                alt={file.name}
                className="h-44 max-w-full rounded-2xl object-contain shadow-sm ring-1 ring-stone-200"
              />
              <div className="text-xs text-stone-600">
                <span className="font-semibold text-stone-900">{file.name}</span> ·{' '}
                {formatSize(file.size)}
              </div>
              <span className="text-[11px] font-medium text-orange-600">
                Nhấn hoặc kéo file khác vào đây để thay đổi
              </span>
            </div>
          ) : (
            <>
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-orange-600 shadow-xs ring-1 ring-stone-200">
                <ImageIcon className="h-7 w-7" />
              </div>
              <p className="mt-4 text-sm font-semibold text-stone-800">
                Kéo thả ảnh vào đây hoặc <span className="text-orange-600">chọn từ máy tính</span>
              </p>
              <p className="mt-1 text-xs text-stone-400">JPG, PNG, WebP · Tối đa 1 MB</p>
            </>
          )}
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={!file || isUploading || (mode === 'direct' && !isAuthenticated)}
            onClick={() => void handleUpload()}
            className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-orange-600 px-5 text-sm font-bold text-white shadow-sm transition hover:bg-orange-700 disabled:opacity-50"
          >
            {isUploading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Đang tải lên…
              </>
            ) : (
              <>
                <Upload className="h-4 w-4" />
                Tải ảnh lên
              </>
            )}
          </button>

          {file && (
            <button
              type="button"
              disabled={isUploading}
              onClick={() => {
                setFile(null)
                setError(null)
                if (inputRef.current) inputRef.current.value = ''
              }}
              className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-4 text-sm font-semibold text-stone-600 hover:bg-stone-50"
            >
              <Trash2 className="h-4 w-4" />
              Bỏ chọn
            </button>
          )}
        </div>

        {/* Latest upload result */}
        {latest && (
          <div className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
            <div className="flex items-center gap-2 text-sm font-bold text-emerald-800">
              <CheckCircle2 className="h-4.5 w-4.5" />
              Kết quả tải lên gần nhất ({latest.filename})
            </div>
            <div>
              <span className="text-xs font-medium text-stone-600">Public URL:</span>
              <div className="mt-1 flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={latest.url}
                  className="h-9 flex-1 rounded-lg bg-white px-3 font-mono text-xs text-stone-800 ring-1 ring-emerald-200"
                />
                <button
                  type="button"
                  onClick={() => void copyText(latest.url, 'URL')}
                  className="inline-flex h-9 items-center gap-1 rounded-lg bg-white px-3 text-xs font-semibold text-stone-700 ring-1 ring-stone-200 hover:bg-stone-50"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Copy
                </button>
                <a
                  href={latest.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-white text-stone-600 ring-1 ring-stone-200 hover:text-orange-600"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>

            {latest.presignedUrl && (
              <div>
                <span className="text-xs font-medium text-stone-600">Presigned URL (tạm thời):</span>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={latest.presignedUrl}
                    className="h-9 flex-1 rounded-lg bg-white px-3 font-mono text-[11px] text-stone-600 ring-1 ring-emerald-200"
                  />
                  <button
                    type="button"
                    onClick={() => void copyText(latest.presignedUrl!, 'Presigned URL')}
                    className="inline-flex h-9 items-center gap-1 rounded-lg bg-white px-3 text-xs font-semibold text-stone-700 ring-1 ring-stone-200 hover:bg-stone-50"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Session Upload History */}
      {history.length > 0 && (
        <section className="rounded-3xl border border-stone-200/80 bg-white p-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-stone-900">
              Lịch sử phiên làm việc ({history.length})
            </h2>
            <button
              type="button"
              onClick={() => setHistory([])}
              className="text-xs font-medium text-stone-400 hover:text-red-600"
            >
              Xóa danh sách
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
