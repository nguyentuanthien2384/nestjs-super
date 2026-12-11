export type UserStatus = 'ACTIVE' | 'INACTIVE' | 'BLOCKED'

export type VerificationCodeType = 'REGISTER' | 'FORGOT_PASSWORD' | 'LOGIN' | 'DISABLE_2FA'

export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'PENDING_PICKUP'
  | 'PENDING_DELIVERY'
  | 'DELIVERED'
  | 'RETURNED'
  | 'CANCELLED'

export type MediaType = 'IMAGE' | 'VIDEO'

export type LangCode = 'vi' | 'en'

export type SortBy = 'createdAt' | 'price' | 'sale'

export type OrderBy = 'asc' | 'desc'

export interface PaginatedRes<T> {
  data: T[]
  totalItems: number
  page: number
  limit: number
  totalPages: number
}

export interface Variant {
  value: string
  options: string[]
}

export interface ProductTranslation {
  id: number
  productId: number
  languageId: string
  name: string
  description: string
}

export interface CategoryTranslation {
  id: number
  categoryId: number
  languageId: string
  name: string
  description: string
}

export interface BrandTranslation {
  id: number
  brandId: number
  languageId: string
  name: string
  description: string
}

export interface Category {
  id: number
  name: string
  logo: string | null
  parentCategoryId: number | null
  createdAt: string
  updatedAt: string
  categoryTranslations?: CategoryTranslation[]
}

export interface GetCategoriesRes {
  data: Category[]
  totalItems: number
}

export interface Brand {
  id: number
  name: string
  logo: string
  createdAt: string
  updatedAt: string
  brandTranslations?: BrandTranslation[]
}

export interface Product {
  id: number
  publishedAt: string | null
  name: string
  basePrice: number
  virtualPrice: number
  brandId: number
  images: string[]
  variants: Variant[]
  createdById: number | null
  createdAt: string
  updatedAt: string
  productTranslations: ProductTranslation[]
}

export interface SKU {
  id: number
  value: string
  price: number
  stock: number
  image: string
  productId: number
}

export interface ProductDetail extends Product {
  skus: SKU[]
  categories: Category[]
  brand: Brand
}

export interface PermissionSummary {
  id: number
  name: string
  module: string
  path: string
  method: string
}

export interface UserProfile {
  id: number
  email: string
  name: string
  phoneNumber: string
  avatar: string | null
  status: UserStatus
  roleId: number
  createdAt: string
  updatedAt: string
  role: {
    id: number
    name: string
    permissions: PermissionSummary[]
  }
}

export interface AuthTokensRes {
  accessToken: string
  refreshToken: string
}

export type AuthTokens = AuthTokensRes

export interface TwoFactorSetupRes {
  secret: string
  uri: string
}

export interface CartItemDetail {
  id: number
  quantity: number
  skuId: number
  userId: number
  createdAt: string
  updatedAt: string
  sku: SKU & {
    product: {
      id: number
      publishedAt: string | null
      name: string
      basePrice: number
      virtualPrice: number
      brandId: number
      images: string[]
      variants: Variant[]
      productTranslations: ProductTranslation[]
    }
  }
}

export interface CartShopGroup {
  shop: {
    id: number
    name: string
    avatar: string | null
  }
  cartItems: CartItemDetail[]
}

export interface OrderReceiver {
  name: string
  phone: string
  address: string
}

export interface OrderItemSnapshot {
  id: number
  productId: number | null
  productName: string
  productTranslations: Array<{
    id: number
    name: string
    description: string
    languageId: string
  }>
  skuPrice: number
  image: string
  skuValue: string
  skuId: number | null
  orderId: number | null
  quantity: number
  createdAt: string
}

export interface OrderSummary {
  id: number
  userId: number
  status: OrderStatus
  shopId: number | null
  paymentId: number
  createdAt: string
  updatedAt: string
  items: OrderItemSnapshot[]
}

export interface OrderDetail extends OrderSummary {
  receiver: OrderReceiver
}

export interface ManageOrderDetail extends OrderDetail {
  nextStatuses: OrderStatus[]
}

export interface CreateOrderShopPayload {
  shopId: number
  receiver: OrderReceiver
  cartItemIds: number[]
}

export interface CreateOrderRes {
  orders: Array<{
    id: number
    userId: number
    status: OrderStatus
    receiver: OrderReceiver
    shopId: number | null
    paymentId: number
    createdAt: string
    updatedAt: string
  }>
  paymentId: number
}

export interface ReviewMedia {
  id: number
  url: string
  type: MediaType
  reviewId: number
  createdAt: string
}

export interface Review {
  id: number
  content: string
  rating: number
  orderId: number
  productId: number
  userId: number
  updateCount: number
  createdAt: string
  updatedAt: string
  medias: ReviewMedia[]
  user: {
    id: number
    name: string
    avatar: string | null
  }
}

export interface PresignedUploadRes {
  presignedUrl: string
  url: string
}

export interface DirectUploadRes {
  data: Array<{ url: string }>
}

export interface MessageRes {
  message: string
}

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH' | 'OPTIONS' | 'HEAD'

export interface Permission {
  id: number
  name: string
  description: string
  module: string
  path: string
  method: HttpMethod
  createdById: number | null
  updatedById: number | null
  createdAt: string
  updatedAt: string
}

export interface Role {
  id: number
  name: string
  description: string
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface RoleDetail extends Role {
  permissions: Permission[]
}

export interface AdminUser {
  id: number
  email: string
  name: string
  phoneNumber: string
  avatar: string | null
  status: UserStatus
  roleId: number
  createdAt: string
  updatedAt: string
  role: {
    id: number
    name: string
  }
}

export interface Language {
  id: string
  name: string
  createdById: number | null
  updatedById: number | null
  createdAt: string
  updatedAt: string
}

export interface GetLanguagesRes {
  data: Language[]
  totalItems: number
}

export interface UpsertSKUPayload {
  value: string
  price: number
  stock: number
  image: string
}

export interface UpsertProductPayload {
  publishedAt: string | null
  name: string
  basePrice: number
  virtualPrice: number
  brandId: number
  images: string[]
  variants: Variant[]
  categories: number[]
  skus: UpsertSKUPayload[]
}
