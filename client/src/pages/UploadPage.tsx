import { useState, type ChangeEvent } from 'react'
import axios from 'axios'
import { CheckCircle2, Copy, Image as ImageIcon, Info, UploadCloud } from 'lucide-react'
import http from '../lib/http'
import { getApiErrorMessage } from '../lib/format'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'

type UploadMode = 'presigned' | 'direct'

export default function UploadPage() {
  const { isAuthenticated } = useAuth()
  const toast = useToast()

  const [mode, setMode] = useState<UploadMode>('presigned')
  const [file, setFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadedUrl, setUploadedUrl] = useState('')
  const [presignedUrl, setPresignedUrl] = useState('')

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0] || null
    if (!selected) return
    if (selected.size > 1024 * 1024) {
      toast.error('Dung lượng file phải nhỏ hơn hoặc bằng 1MB theo cấu hình backend.')
      return
    }
    setFile(selected)
    setUploadedUrl('')
    setPresignedUrl('')
    const objectUrl = URL.createObjectURL(selected)
    setPreviewUrl(objectUrl)
  }

  const handleUpload = async () => {
    if (!file) {
      toast.warning('Vui lòng chọn một file ảnh trước.')
      return
    }
    setUploading(true)
    try {
      if (mode === 'presigned') {
        const res = await http.post<{ presignedUrl: string; url: string }>(
          '/media/images/upload/presigned-url',
          {
            filename: file.name,
            filesize: file.size,
          },
        )
        setPresignedUrl(res.data.presignedUrl)
        await axios.put(res.data.presignedUrl, file, {
          headers: { 'Content-Type': file.type || 'application/octet-stream' },
        })
        setUploadedUrl(res.data.url)
        toast.success('Upload qua Presigned URL thành công!')
      } else {
        if (!isAuthenticated) {
          toast.warning('Upload trực tiếp (multipart) yêu cầu đăng nhập.')
          return
        }
        const formData = new FormData()
        formData.append('files', file)
        const res = await http.post<{ data: Array<{ url: string }> }>(
          '/media/images/upload',
          formData,
          { headers: { 'Content-Type': 'multipart/form-data' } },
        )
        const firstUrl = res.data.data?.[0]?.url || ''
        setUploadedUrl(firstUrl)
        toast.success('Upload trực tiếp lên S3 thành công!')
      }
    } catch (err) {
      toast.error(
        getApiErrorMessage(err, 'Upload thất bại. Kiểm tra cấu hình S3 trong ecom/.env.'),
      )
    } finally {
      setUploading(false)
    }
  }

  const copyUrl = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      toast.success('Đã sao chép URL!')
    } catch {
      toast.info(text)
    }
  }

  return (
    <div className='mx-auto max-w-3xl space-y-6 px-4 py-6 sm:px-6'>
      <div>
        <h1 className='text-2xl font-extrabold text-stone-900'>Upload hình ảnh (S3)</h1>
        <p className='text-sm text-stone-500'>
          Hỗ trợ JPG, JPEG, PNG, WEBP dung lượng tối đa 1MB qua Presigned URL hoặc Multipart.
        </p>
      </div>

      <div className='flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs leading-relaxed text-amber-900'>
        <Info className='mt-0.5 h-4 w-4 shrink-0 text-amber-600' />
        <span>
          Lưu ý: Chức năng upload thực tế phụ thuộc vào thông tin bucket S3 (<code>S3_BUCKET_NAME</code>,{' '}
          <code>S3_ACCESS_KEY</code>, <code>S3_SECRET_KEY</code>) cấu hình trong{' '}
          <code>ecom/.env</code>.
        </span>
      </div>

      <div className='space-y-5 rounded-3xl border border-stone-200 bg-white p-6 shadow-xs'>
        {/* Mode Switcher */}
        <div className='flex gap-2'>
          <button
            type='button'
            onClick={() => setMode('presigned')}
            className={`flex-1 rounded-xl border py-2.5 text-xs font-bold transition ${
              mode === 'presigned'
                ? 'border-orange-600 bg-orange-50 text-orange-700'
                : 'border-stone-200 text-stone-600 hover:bg-stone-50'
            }`}
          >
            Presigned URL (Public)
          </button>
          <button
            type='button'
            onClick={() => setMode('direct')}
            className={`flex-1 rounded-xl border py-2.5 text-xs font-bold transition ${
              mode === 'direct'
                ? 'border-orange-600 bg-orange-50 text-orange-700'
                : 'border-stone-200 text-stone-600 hover:bg-stone-50'
            }`}
          >
            Upload trực tiếp (Cần đăng nhập)
          </button>
        </div>

        {/* File Picker */}
        <label className='flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-stone-300 bg-stone-50/70 p-8 text-center transition hover:border-orange-500 hover:bg-orange-50/30'>
          <div className='flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-100 text-orange-600'>
            <UploadCloud className='h-6 w-6' />
          </div>
          <div>
            <p className='text-sm font-bold text-stone-800'>
              {file ? file.name : 'Nhấn để chọn ảnh từ máy tính'}
            </p>
            <p className='mt-0.5 text-xs text-stone-500'>
              {file
                ? `${(file.size / 1024).toFixed(1)} KB · ${file.type}`
                : 'PNG, JPG, WEBP tối đa 1MB'}
            </p>
          </div>
          <input
            type='file'
            accept='image/png,image/jpeg,image/webp'
            onChange={handleFileChange}
            className='hidden'
          />
        </label>

        {previewUrl && (
          <div className='flex items-center gap-4 rounded-2xl border border-stone-200 p-3'>
            <img
              src={previewUrl}
              alt='Xem trước'
              className='h-20 w-20 rounded-xl object-cover'
            />
            <div className='min-w-0 flex-1'>
              <p className='truncate text-sm font-bold text-stone-800'>{file?.name}</p>
              <p className='text-xs text-stone-500'>Ảnh xem trước cục bộ</p>
            </div>
            <button
              type='button'
              disabled={uploading}
              onClick={() => void handleUpload()}
              className='rounded-xl bg-orange-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-orange-700 disabled:opacity-50'
            >
              {uploading ? 'Đang tải lên...' : 'Tải lên'}
            </button>
          </div>
        )}

        {uploadedUrl && (
          <div className='space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4'>
            <div className='flex items-center gap-2 text-sm font-bold text-emerald-700'>
              <CheckCircle2 className='h-4 w-4' />
              Kết quả upload
            </div>
            <div className='flex items-center gap-3'>
              <img
                src={uploadedUrl}
                alt='Uploaded'
                className='h-20 w-20 rounded-xl border border-emerald-200 bg-white object-cover'
              />
              <div className='min-w-0 flex-1 space-y-2 text-xs'>
                <div className='flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5 border border-emerald-200'>
                  <a
                    href={uploadedUrl}
                    target='_blank'
                    rel='noreferrer'
                    className='truncate font-medium text-orange-600 hover:underline'
                  >
                    {uploadedUrl}
                  </a>
                  <button
                    type='button'
                    onClick={() => void copyUrl(uploadedUrl)}
                    className='shrink-0 text-stone-500 hover:text-orange-600'
                  >
                    <Copy className='h-3.5 w-3.5' />
                  </button>
                </div>
                {presignedUrl && (
                  <p className='truncate text-[11px] text-stone-500'>
                    <ImageIcon className='mr-1 inline h-3 w-3' />
                    Presigned URL đã được ký và upload thành công.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

