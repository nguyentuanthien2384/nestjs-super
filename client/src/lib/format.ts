import axios from 'axios'
import type { LangCode, OrderStatus, ProductTranslation } from '../types/api'

const vndFormatterVi = new Intl.NumberFormat('vi-VN', {
  style: 'currency',
  currency: 'VND',
  maximumFractionDigits: 0
})

const vndFormatterEn = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 0
})

export function getCurrentLang(): LangCode {
  if (typeof window === 'undefined') return 'vi'
  return localStorage.getItem('lang') === 'en' ? 'en' : 'vi'
}

export function formatCurrency(amount: number, lang: LangCode = getCurrentLang()): string {
  const safe = Number.isFinite(amount) ? amount : 0
  if (lang === 'en') {
    return `${vndFormatterEn.format(safe)} ₫`
  }
  return vndFormatterVi.format(safe)
}

export function formatDate(
  iso: string,
  includeTime = true,
  lang: LangCode = getCurrentLang()
): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : 'vi-VN', {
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

const KNOWN_ERROR_MESSAGES_VI: Record<string, string> = {
  'Error.InvalidPassword': 'Mật khẩu không chính xác.',
  'Error.EmailNotFound': 'Email chưa được đăng ký trong hệ thống.',
  'Error.EmailAlreadyExists': 'Email này đã được sử dụng.',
  'Error.InvalidOTP': 'Mã OTP không đúng.',
  'Error.OTPExpired': 'Mã OTP đã hết hạn. Vui lòng gửi mã mới.',
  'Error.FailedToSendOTP': 'Không thể gửi mã OTP tới email lúc này. Vui lòng thử lại sau.',
  'Error.InvalidTOTPAndCode': 'Tài khoản đã bật 2FA. Vui lòng nhập mã TOTP hoặc mã OTP email.',
  'Error.InvalidTOTP': 'Mã xác thực 2FA (TOTP) không hợp lệ.',
  'Error.TOTPAlreadyEnabled': 'Xác thực 2FA đã được kích hoạt trước đó.',
  'Error.TOTPNotEnabled': 'Tài khoản chưa kích hoạt xác thực 2FA.',
  'Error.ConfirmPasswordNotMatch': 'Mật khẩu xác nhận không khớp.',
  'Error.UnauthorizedAccess': 'Phiên đăng nhập không hợp lệ hoặc bạn không có quyền truy cập.',
  'Error.InvalidAccessToken': 'Phiên đăng nhập đã hết hạn.',
  'Error.MissingAccessToken': 'Bạn cần đăng nhập để thực hiện thao tác này.',
  'Error.RefreshTokenAlreadyUsed': 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  'Error.FailedToGetGoogleUserInfo': 'Không thể lấy thông tin tài khoản Google.',
  'Error.SKU.NotFound': 'Phiên bản sản phẩm (SKU) không tồn tại.',
  'Error.SKU.OutOfStock': 'Sản phẩm không đủ tồn kho.',
  'Error.OutOfStockSKU': 'Sản phẩm không đủ tồn kho.',
  'Error.Product.NotFound': 'Không tìm thấy sản phẩm.',
  'Error.ProductNotFound': 'Không tìm thấy sản phẩm.',
  'Error.CartItem.NotFound': 'Không tìm thấy sản phẩm trong giỏ hàng.',
  'Error.NotFoundCartItem': 'Không tìm thấy sản phẩm trong giỏ hàng.',
  'Error.CartItem.InvalidQuantity': 'Số lượng vượt quá tồn kho hiện có.',
  'Error.OrderNotFound': 'Không tìm thấy đơn hàng.',
  'Error.OrderStatusChanged': 'Đơn hàng vừa đổi trạng thái. Vui lòng kiểm tra lại trước khi cập nhật.',
  'Error.InvalidOrderStatusTransition': 'Không thể chuyển đơn hàng sang trạng thái đã chọn.',
  'Error.CannotCancelOrder': 'Chỉ có thể hủy đơn hàng ở trạng thái Chờ thanh toán.',
  'Error.SKUNotBelongToShop': 'Sản phẩm không thuộc cửa hàng đã chọn.',
  'Error.VersionConflict': 'Dữ liệu tồn kho vừa thay đổi, vui lòng thử lại.',
  'Error.NotFound': 'Không tìm thấy dữ liệu yêu cầu.',
  'Error.UserAlreadyExists': 'Email người dùng đã tồn tại.',
  'Error.RoleNotFound': 'Vai trò không tồn tại.',
  'Error.CannotUpdateOrDeleteYourself': 'Không thể tự cập nhật hoặc xóa tài khoản của chính mình.',
  'Error.CannotUpdateAdminUser': 'Không có quyền cập nhật tài khoản Quản trị viên.',
  'Error.CannotDeleteAdminUser': 'Không có quyền xóa tài khoản Quản trị viên.',
  'Error.CannotSetAdminRoleToUser': 'Không có quyền gán vai trò Quản trị viên.',
  'Error.RoleAlreadyExists': 'Tên vai trò đã tồn tại.',
  'Error.ProhibitedActionOnBaseRole': 'Không thể chỉnh sửa hoặc xóa vai trò mặc định của hệ thống.',
  'Error.PermissionAlreadyExists': 'Phân quyền này (path + method) đã tồn tại.',
  'Error.LanguageAlreadyExists': 'Mã ngôn ngữ đã tồn tại.',
  'Error.BrandTranslationAlreadyExists': 'Bản dịch thương hiệu cho ngôn ngữ này đã tồn tại.',
  'Error.CategoryTranslationAlreadyExists': 'Bản dịch danh mục cho ngôn ngữ này đã tồn tại.',
  'Error.ProductTranslationAlreadyExists': 'Bản dịch sản phẩm cho ngôn ngữ này đã tồn tại.',
  'SKU already exists in cart': 'Phân loại (SKU) này đã có trong giỏ hàng.',
  'Cannot set category as its own parent': 'Không thể chọn chính danh mục này làm danh mục cha.'
}

const KNOWN_ERROR_MESSAGES_EN: Record<string, string> = {
  'Error.InvalidPassword': 'Incorrect password.',
  'Error.EmailNotFound': 'Email is not registered.',
  'Error.EmailAlreadyExists': 'This email is already in use.',
  'Error.InvalidOTP': 'Invalid OTP code.',
  'Error.OTPExpired': 'OTP code has expired. Please request a new one.',
  'Error.FailedToSendOTP': 'Unable to send OTP email right now. Please try again later.',
  'Error.InvalidTOTPAndCode': '2FA is enabled. Please enter your TOTP or email OTP code.',
  'Error.InvalidTOTP': 'Invalid 2FA (TOTP) code.',
  'Error.TOTPAlreadyEnabled': '2FA is already enabled.',
  'Error.TOTPNotEnabled': '2FA is not enabled on this account.',
  'Error.ConfirmPasswordNotMatch': 'Password confirmation does not match.',
  'Error.UnauthorizedAccess': 'Invalid session or insufficient permissions.',
  'Error.InvalidAccessToken': 'Your session has expired.',
  'Error.MissingAccessToken': 'Please sign in to perform this action.',
  'Error.RefreshTokenAlreadyUsed': 'Session expired. Please sign in again.',
  'Error.FailedToGetGoogleUserInfo': 'Unable to retrieve Google account details.',
  'Error.SKU.NotFound': 'Product variant (SKU) does not exist.',
  'Error.SKU.OutOfStock': 'Insufficient stock for this item.',
  'Error.OutOfStockSKU': 'Insufficient stock for this item.',
  'Error.Product.NotFound': 'Product not found.',
  'Error.ProductNotFound': 'Product not found.',
  'Error.CartItem.NotFound': 'Cart item not found.',
  'Error.NotFoundCartItem': 'Cart item not found.',
  'Error.CartItem.InvalidQuantity': 'Requested quantity exceeds available stock.',
  'Error.OrderNotFound': 'Order not found.',
  'Error.OrderStatusChanged': 'The order status changed. Review the latest status before updating.',
  'Error.InvalidOrderStatusTransition': 'This order cannot move to the selected status.',
  'Error.CannotCancelOrder': 'Only Pending Payment orders can be cancelled.',
  'Error.SKUNotBelongToShop': 'Product does not belong to the selected store.',
  'Error.VersionConflict': 'Inventory changed concurrently. Please try again.',
  'Error.NotFound': 'Requested resource was not found.',
  'Error.UserAlreadyExists': 'User email already exists.',
  'Error.RoleNotFound': 'Role not found.',
  'Error.CannotUpdateOrDeleteYourself': 'Cannot update or delete your own account.',
  'Error.CannotUpdateAdminUser': 'Not allowed to update an Administrator account.',
  'Error.CannotDeleteAdminUser': 'Not allowed to delete an Administrator account.',
  'Error.CannotSetAdminRoleToUser': 'Not allowed to assign the Administrator role.',
  'Error.RoleAlreadyExists': 'Role name already exists.',
  'Error.ProhibitedActionOnBaseRole': 'System default roles cannot be edited or deleted.',
  'Error.PermissionAlreadyExists': 'This permission (path + method) already exists.',
  'Error.LanguageAlreadyExists': 'Language code already exists.',
  'Error.BrandTranslationAlreadyExists': 'A brand translation for this language already exists.',
  'Error.CategoryTranslationAlreadyExists': 'A category translation for this language already exists.',
  'Error.ProductTranslationAlreadyExists': 'A product translation for this language already exists.',
  'SKU already exists in cart': 'This SKU variant is already in your cart.',
  'Cannot set category as its own parent': 'Cannot set a category as its own parent.'
}

function getErrorMap(lang: LangCode): Record<string, string> {
  return lang === 'en' ? KNOWN_ERROR_MESSAGES_EN : KNOWN_ERROR_MESSAGES_VI
}

function translateMessage(msg: string, lang: LangCode): string {
  return getErrorMap(lang)[msg] ?? msg
}

export interface ParsedApiError {
  message: string
  rawCodes: string[]
  status?: number
}

export function parseApiError(
  error: unknown,
  fallback?: string,
  lang: LangCode = getCurrentLang()
): ParsedApiError {
  const defaultFallback =
    fallback ??
    (lang === 'en' ? 'An error occurred. Please try again.' : 'Đã xảy ra lỗi. Vui lòng thử lại.')

  if (!axios.isAxiosError(error)) {
    if (error instanceof Error && error.message) {
      return { message: error.message, rawCodes: [] }
    }
    return { message: defaultFallback, rawCodes: [] }
  }

  const status = error.response?.status
  if (status === 429) {
    return {
      message:
        lang === 'en'
          ? 'Too many requests (429 Rate Limit). Please wait a few seconds and try again.'
          : 'Bạn thao tác quá nhanh (429 Rate Limit). Vui lòng đợi vài giây rồi thử lại.',
      rawCodes: ['RATE_LIMIT'],
      status
    }
  }

  if (!error.response) {
    return {
      message:
        lang === 'en'
          ? 'Cannot connect to server. Please check your network connection and try again.'
          : 'Không thể kết nối máy chủ. Vui lòng kiểm tra kết nối mạng và thử lại.',
      rawCodes: ['NETWORK_ERROR']
    }
  }

  const data = error.response.data as {
    message?: string | Array<string | { path?: string; message?: string }>
    error?: string
  } | undefined

  const msg = data?.message
  const errorMap = getErrorMap(lang)
  if (typeof msg === 'string' && msg.trim()) {
    return { message: translateMessage(msg, lang), rawCodes: [msg], status }
  }

  if (Array.isArray(msg) && msg.length > 0) {
    const rawCodes: string[] = []
    const lines = Array.from(
      new Set(
        msg
          .map((item) => {
            if (typeof item === 'string') {
              rawCodes.push(item)
              return translateMessage(item, lang)
            }
            if (item && typeof item === 'object' && item.message) {
              rawCodes.push(item.message)
              const text = translateMessage(item.message, lang)
              if (errorMap[item.message]) return text
              return item.path ? `${item.path}: ${text}` : text
            }
            return ''
          })
          .filter(Boolean)
      )
    )
    if (lines.length > 0) {
      return { message: lines.join(' · '), rawCodes, status }
    }
  }

  if (typeof data?.error === 'string' && data.error.trim()) {
    return { message: translateMessage(data.error, lang), rawCodes: [data.error], status }
  }

  return { message: defaultFallback, rawCodes: [], status }
}

export function getApiErrorMessage(
  error: unknown,
  fallback?: string,
  lang: LangCode = getCurrentLang()
): string {
  return parseApiError(error, fallback, lang).message
}

const ORDER_STATUS_STYLES: Record<
  OrderStatus,
  { vi: string; en: string; badgeClass: string; dotClass: string }
> = {
  PENDING_PAYMENT: {
    vi: 'Chờ thanh toán',
    en: 'Pending Payment',
    badgeClass: 'bg-amber-50 text-amber-700 ring-1 ring-amber-600/20',
    dotClass: 'bg-amber-500'
  },
  PENDING_PICKUP: {
    vi: 'Chờ lấy hàng',
    en: 'Pending Pickup',
    badgeClass: 'bg-sky-50 text-sky-700 ring-1 ring-sky-600/20',
    dotClass: 'bg-sky-500'
  },
  PENDING_DELIVERY: {
    vi: 'Đang giao',
    en: 'In Delivery',
    badgeClass: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-600/20',
    dotClass: 'bg-indigo-500'
  },
  DELIVERED: {
    vi: 'Đã giao',
    en: 'Delivered',
    badgeClass: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20',
    dotClass: 'bg-emerald-500'
  },
  RETURNED: {
    vi: 'Trả hàng',
    en: 'Returned',
    badgeClass: 'bg-purple-50 text-purple-700 ring-1 ring-purple-600/20',
    dotClass: 'bg-purple-500'
  },
  CANCELLED: {
    vi: 'Đã hủy',
    en: 'Cancelled',
    badgeClass: 'bg-stone-100 text-stone-600 ring-1 ring-stone-500/20',
    dotClass: 'bg-stone-400'
  }
}

export function getOrderStatusMeta(
  status: OrderStatus,
  lang: LangCode = getCurrentLang()
): { label: string; badgeClass: string; dotClass: string } {
  const entry = ORDER_STATUS_STYLES[status]
  return {
    label: entry[lang],
    badgeClass: entry.badgeClass,
    dotClass: entry.dotClass
  }
}

export function getOrderStatusTabs(
  lang: LangCode = getCurrentLang()
): Array<{ key: OrderStatus | 'ALL'; label: string }> {
  return [
    { key: 'ALL', label: lang === 'en' ? 'All' : 'Tất cả' },
    { key: 'PENDING_PAYMENT', label: ORDER_STATUS_STYLES.PENDING_PAYMENT[lang] },
    { key: 'PENDING_PICKUP', label: ORDER_STATUS_STYLES.PENDING_PICKUP[lang] },
    { key: 'PENDING_DELIVERY', label: ORDER_STATUS_STYLES.PENDING_DELIVERY[lang] },
    { key: 'DELIVERED', label: ORDER_STATUS_STYLES.DELIVERED[lang] },
    { key: 'RETURNED', label: ORDER_STATUS_STYLES.RETURNED[lang] },
    { key: 'CANCELLED', label: ORDER_STATUS_STYLES.CANCELLED[lang] }
  ]
}

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  PENDING_PAYMENT: {
    label: ORDER_STATUS_STYLES.PENDING_PAYMENT.vi,
    badgeClass: ORDER_STATUS_STYLES.PENDING_PAYMENT.badgeClass,
    dotClass: ORDER_STATUS_STYLES.PENDING_PAYMENT.dotClass
  },
  PENDING_PICKUP: {
    label: ORDER_STATUS_STYLES.PENDING_PICKUP.vi,
    badgeClass: ORDER_STATUS_STYLES.PENDING_PICKUP.badgeClass,
    dotClass: ORDER_STATUS_STYLES.PENDING_PICKUP.dotClass
  },
  PENDING_DELIVERY: {
    label: ORDER_STATUS_STYLES.PENDING_DELIVERY.vi,
    badgeClass: ORDER_STATUS_STYLES.PENDING_DELIVERY.badgeClass,
    dotClass: ORDER_STATUS_STYLES.PENDING_DELIVERY.dotClass
  },
  DELIVERED: {
    label: ORDER_STATUS_STYLES.DELIVERED.vi,
    badgeClass: ORDER_STATUS_STYLES.DELIVERED.badgeClass,
    dotClass: ORDER_STATUS_STYLES.DELIVERED.dotClass
  },
  RETURNED: {
    label: ORDER_STATUS_STYLES.RETURNED.vi,
    badgeClass: ORDER_STATUS_STYLES.RETURNED.badgeClass,
    dotClass: ORDER_STATUS_STYLES.RETURNED.dotClass
  },
  CANCELLED: {
    label: ORDER_STATUS_STYLES.CANCELLED.vi,
    badgeClass: ORDER_STATUS_STYLES.CANCELLED.badgeClass,
    dotClass: ORDER_STATUS_STYLES.CANCELLED.dotClass
  }
}

export const ORDER_STATUS_TABS: Array<{ key: OrderStatus | 'ALL'; label: string }> =
  getOrderStatusTabs('vi')
