import { useRef, useState, type ChangeEvent } from 'react'
import { ImagePlus, Loader2 } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { getApiErrorMessage } from '../lib/format'
import { useI18n } from '../lib/i18n'
import {
  formatFileSize,
  getMediaUploadAccess,
  MAX_DIRECT_UPLOAD_FILES,
  uploadImagesAuto,
  validateImageFile
} from '../lib/mediaUpload'

interface ImageUploadButtonProps {
  onUploaded: (urls: string[]) => void
  multiple?: boolean
  label?: string
  compact?: boolean
  disabled?: boolean
  className?: string
}

export default function ImageUploadButton({
  onUploaded,
  multiple = false,
  label,
  compact = false,
  disabled = false,
  className = ''
}: ImageUploadButtonProps) {
  const { user, isAuthenticated } = useAuth()
  const { lang, t } = useI18n()
  const toast = useToast()
  const inputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)

  const access = getMediaUploadAccess(user?.role.permissions, user?.role.name)
  if (!isAuthenticated || (!access.direct && !access.presigned)) {
    return null
  }

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const rawFiles = Array.from(e.target.files ?? [])
    if (rawFiles.length === 0) return

    const limit = multiple ? MAX_DIRECT_UPLOAD_FILES : 1
    const candidates = rawFiles.slice(0, limit)
    if (multiple && rawFiles.length > limit) {
      toast.warning(t('upload.maxFilesExceeded', { max: limit }))
    }

    const validFiles: File[] = []
    for (const file of candidates) {
      const reason = validateImageFile(file)
      if (reason === 'invalidType') {
        toast.error(`${file.name}: ${t('upload.invalidType')}`)
      } else if (reason === 'tooLarge') {
        toast.error(`${file.name}: ${t('upload.fileTooLarge', { size: formatFileSize(file.size) })}`)
      } else {
        validFiles.push(file)
      }
    }

    if (validFiles.length === 0) {
      if (inputRef.current) inputRef.current.value = ''
      return
    }

    setUploading(true)
    try {
      const urls = await uploadImagesAuto(validFiles, access)
      if (urls.length > 0) {
        onUploaded(urls)
        toast.success(t('upload.success'))
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, t('upload.failed'), lang))
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple={multiple}
        onChange={(e) => void handleFileChange(e)}
        className="hidden"
      />
      <button
        type="button"
        disabled={disabled || uploading}
        onClick={() => inputRef.current?.click()}
        title={label ?? t('upload.inlineBtn')}
        className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-white font-semibold text-stone-700 transition hover:border-orange-300 hover:bg-orange-50/60 hover:text-orange-700 disabled:opacity-50 ${
          compact ? 'h-9 px-2.5 text-xs' : 'h-10 px-3.5 text-xs'
        } ${className}`}
      >
        {uploading ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin text-orange-600" />
        ) : (
          <ImagePlus className="h-3.5 w-3.5 text-orange-600" />
        )}
        <span>{uploading ? t('upload.inlineUploading') : (label ?? t('upload.inlineBtn'))}</span>
      </button>
    </>
  )
}

