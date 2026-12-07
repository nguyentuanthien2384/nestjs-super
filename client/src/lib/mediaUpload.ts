import axios from 'axios'
import http from './http'
import type { DirectUploadRes, PermissionSummary, PresignedUploadRes } from '../types/api'

export const MAX_IMAGE_BYTES = 1 * 1024 * 1024
export const MAX_DIRECT_UPLOAD_FILES = 100
export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const

export interface MediaUploadAccess {
  direct: boolean
  presigned: boolean
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export function validateImageFile(file: File): 'invalidType' | 'tooLarge' | null {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type as (typeof ACCEPTED_IMAGE_TYPES)[number])) {
    return 'invalidType'
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return 'tooLarge'
  }
  return null
}

export function getMediaUploadAccess(
  permissions: PermissionSummary[] | undefined,
  roleName?: string
): MediaUploadAccess {
  if (roleName === 'ADMIN') {
    return { direct: true, presigned: true }
  }
  const list = permissions ?? []
  return {
    direct: list.some((p) => p.method === 'POST' && p.path === '/media/images/upload'),
    presigned: list.some((p) => p.method === 'POST' && p.path === '/media/images/upload/presigned-url')
  }
}

export async function uploadDirectImages(
  files: File[]
): Promise<Array<{ filename: string; url: string }>> {
  const formData = new FormData()
  for (const file of files) {
    formData.append('files', file)
  }
  const res = await http.post<DirectUploadRes>('/media/images/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  })
  return files.map((file, idx) => ({
    filename: file.name,
    url: res.data.data[idx]?.url ?? ''
  }))
}

export async function uploadPresignedImage(
  file: File
): Promise<{ filename: string; url: string; presignedUrl: string }> {
  const res = await http.post<PresignedUploadRes>('/media/images/upload/presigned-url', {
    filename: file.name,
    filesize: file.size
  })
  await axios.put(res.data.presignedUrl, file, {
    headers: { 'Content-Type': file.type }
  })
  return {
    filename: file.name,
    url: res.data.url,
    presignedUrl: res.data.presignedUrl
  }
}

export async function uploadImagesAuto(
  files: File[],
  access: MediaUploadAccess
): Promise<string[]> {
  if (files.length === 0) return []
  if (access.direct) {
    const uploaded = await uploadDirectImages(files)
    return uploaded.map((item) => item.url).filter(Boolean)
  }
  if (access.presigned) {
    const urls: string[] = []
    for (const file of files) {
      const item = await uploadPresignedImage(file)
      if (item.url) urls.push(item.url)
    }
    return urls
  }
  return []
}

