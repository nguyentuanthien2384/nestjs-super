import axios from 'axios'
import type { LangCode, OrderStatus, ProductTranslation } from '../types/api'

const vndFormatter = new Intl.NumberFormat('vi-VN', {
  style: 'currency',
  currency: 'VND',
  maximumFractionDigits: 0
})

export function formatCurrency(amount: number): string {
  return vndFormatter.format(Number.isFinite(amount) ? amount : 0)
}

export function formatDate(iso: string, includeTime = true): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    ...(includeTime ? { hour: '2-digit', minute: '2-digit' } : {})
  }).format(date)
}

export function getDiscountPercent(basePrice: number, virtualPrice: number): number | null {
  if (virtualPrice <= basePrice || basePrice <= 0) return null
  const pct = Math.round(((virtualPrice - basePrice) / virtualPrice) * 100)
  return pct >= 1 && pct <= 99 ? pct : null
}

export function getValidImageUrl(url?: string | null): string | null {
  if (!url) return null
  const trimmed = url.trim()
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  return null
}

export function getLocalizedName(
  fallbackName: string,
  translations: Array<{ languageId: string; name: string }> | undefined,
  lang: LangCode
): string {
  const match = translations?.find((t) => t.languageId === lang && t.name?.trim())
  return match?.name ?? fallbackName
}

export function getLocalizedProductName(
  fallbackName: string,
  translations: Array<Pick<ProductTranslation, 'languageId' | 'name'>> | undefined,
  lang: LangCode
): string {
  return getLocalizedName(fallbackName, translations, lang)
}

export function getLocalizedProductDesc(
  translations: Array<Pick<ProductTranslation, 'languageId' | 'description'>> | undefined,
  lang: LangCode
): string | null {
  const match = translations?.find((t) => t.languageId === lang && t.description?.trim())
  if (match) return match.description
  const first = translations?.find((t) => t.description?.trim())
  return first?.description ?? null
}

export function getInitials(name?: string | null): string {
  if (!name?.trim()) return 'U'
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export function getSafeRedirectPath(raw: string | null): string {
  if (!raw) return '/'
  if (raw.startsWith('/') && !raw.startsWith('//')) return raw
  return '/'
}

const KNOWN_ERROR_MESSAGES: Record<string, string> = {
  'Error.InvalidPassword': 'Mật khẩu không chính xác.',
  'Error.EmailNotFound': 'Email chưa được đăng ký trong hệ thống.',
  'Error.EmailAlreadyExists': 'Email này đã được sử dụng.',
  'Error.InvalidOTP': 'Mã OTP không đúng.',
  'Error.OTPExpired': 'Mã OTP đã hết hạn. Vui lòng gửi mã mới.',
  'Error.FailedToSendOTP': 'Không thể gửi email OTP. Hãy kiểm tra RESEND_API_KEY trong ecom/.env.',
  'Error.InvalidTOTPAndCode': 'Tài khoản đã bật 2FA. Vui lòng nhập mã TOTP hoặc mã OTP email.',
  'Error.InvalidTOTP': 'Mã xác thực 2FA (TOTP) không hợp lệ.',
  'Error.TOTPAlreadyEnabled': 'Xác thực 2FA đã được kích hoạt trước đó.',
  'Error.TOTPNotEnabled': 'Tài khoản chưa kích hoạt xác thực 2FA.',
  'Error.ConfirmPasswordNotMatch': 'Mật khẩu xác nhận không khớp.',
  'Error.UnauthorizedAccess': 'Phiên đăng nhập không hợp lệ hoặc bạn không có quyền truy cập.',
  'Error.InvalidAccessToken': 'Phiên đăng nhập đã hết hạn.',
  'Error.RefreshTokenAlreadyUsed': 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  'Error.SKUNotFound': 'Phiên bản sản phẩm (SKU) không tồn tại.',
  'Error.OutOfStock': 'Sản phẩm không đủ tồn kho.',
  'Error.ProductNotFound': 'Không tìm thấy sản phẩm.',
  'Error.CartItemNotFound': 'Không tìm thấy sản phẩm trong giỏ hàng.',
  'Error.OrderNotFound': 'Không tìm thấy đơn hàng.',
  'Error.CannotCancelOrder': 'Chỉ có thể hủy đơn hàng ở trạng thái Chờ thanh toán.',
  'Error.NotFoundRecord': 'Không tìm thấy dữ liệu yêu cầu.'
}

function translateMessage(msg: string): string {
  return KNOWN_ERROR_MESSAGES[msg] ?? msg
}

export interface ParsedApiError {
  message: string
  rawCodes: string[]
  status?: number
}

export function parseApiError(error: unknown, fallback = 'Đã xảy ra lỗi. Vui lòng thử lại.'): ParsedApiError {
  if (!axios.isAxiosError(error)) {
    if (error instanceof Error && error.message) {
      return { message: error.message, rawCodes: [] }
    }
    return { message: fallback, rawCodes: [] }
  }

  const status = error.response?.status
  if (status === 429) {
    return {
      message: 'Bạn thao tác quá nhanh (429 Rate Limit). Vui lòng đợi vài giây rồi thử lại.',
      rawCodes: ['RATE_LIMIT'],
      status
    }
  }

  if (!error.response) {
    return {
      message: 'Không thể kết nối máy chủ API (http://localhost:3000). Hãy kiểm tra backend ecom đang chạy.',
      rawCodes: ['NETWORK_ERROR']
    }
  }

  const data = error.response.data as {
    message?: string | Array<string | { path?: string; message?: string }>
    error?: string
  } | undefined

  const msg = data?.message
  if (typeof msg === 'string' && msg.trim()) {
    return { message: translateMessage(msg), rawCodes: [msg], status }
  }

  if (Array.isArray(msg) && msg.length > 0) {
    const rawCodes: string[] = []
    const lines = msg
      .map((item) => {
        if (typeof item === 'string') {
          rawCodes.push(item)
          return translateMessage(item)
        }
        if (item && typeof item === 'object' && item.message) {
          rawCodes.push(item.message)
          const text = translateMessage(item.message)
          return item.path ? `${item.path}: ${text}` : text
        }
        return ''
      })
      .filter(Boolean)
    if (lines.length > 0) {
      return { message: lines.join(' · '), rawCodes, status }
    }
  }

  if (typeof data?.error === 'string' && data.error.trim()) {
    return { message: translateMessage(data.error), rawCodes: [data.error], status }
  }

  return { message: fallback, rawCodes: [], status }
}

export function getApiErrorMessage(error: unknown, fallback = 'Đã xảy ra lỗi. Vui lòng thử lại.'): string {
  return parseApiError(error, fallback).message
}

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  PENDING_PAYMENT: {
    label: 'Chờ thanh toán',
    badgeClass: 'bg-amber-50 text-amber-700 ring-1 ring-amber-600/20',
    dotClass: 'bg-amber-500'
  },
  PENDING_PICKUP: {
    label: 'Chờ lấy hàng',
    badgeClass: 'bg-sky-50 text-sky-700 ring-1 ring-sky-600/20',
    dotClass: 'bg-sky-500'
  },
  PENDING_DELIVERY: {
    label: 'Đang giao',
    badgeClass: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-600/20',
    dotClass: 'bg-indigo-500'
  },
  DELIVERED: {
    label: 'Đã giao',
    badgeClass: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20',
    dotClass: 'bg-emerald-500'
  },
  RETURNED: {
    label: 'Trả hàng',
    badgeClass: 'bg-purple-50 text-purple-700 ring-1 ring-purple-600/20',
    dotClass: 'bg-purple-500'
  },
  CANCELLED: {
    label: 'Đã hủy',
    badgeClass: 'bg-stone-100 text-stone-600 ring-1 ring-stone-500/20',
    dotClass: 'bg-stone-400'
  }
}

export const ORDER_STATUS_TABS: Array<{ key: OrderStatus | 'ALL'; label: string }> = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'PENDING_PAYMENT', label: 'Chờ thanh toán' },
  { key: 'PENDING_PICKUP', label: 'Chờ lấy hàng' },
  { key: 'PENDING_DELIVERY', label: 'Đang giao' },
  { key: 'DELIVERED', label: 'Đã giao' },
  { key: 'RETURNED', label: 'Trả hàng' },
  { key: 'CANCELLED', label: 'Đã hủy' }
]
