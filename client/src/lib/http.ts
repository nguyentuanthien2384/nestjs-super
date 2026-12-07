import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios'
import type { AuthTokensRes } from '../types/api'

export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000'
export const AUTH_LOGOUT_EVENT = 'auth:logout'
export const AUTH_TOKEN_REFRESHED_EVENT = 'auth:token-refreshed'

const SKIP_REFRESH_PATHS = [
  '/auth/login',
  '/auth/register',
  '/auth/refresh-token',
  '/auth/forgot-password',
  '/auth/otp',
  '/auth/logout'
]

function serializeParams(params: Record<string, unknown>): string {
  const searchParams = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item !== undefined && item !== null && item !== '') {
          searchParams.append(key, String(item))
        }
      }
    } else {
      searchParams.append(key, String(value))
    }
  }
  return searchParams.toString()
}

const http = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json'
  },
  paramsSerializer: {
    serialize: serializeParams
  }
})

http.interceptors.request.use((config) => {
  const accessToken = localStorage.getItem('accessToken')
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`
  }
  const lang = localStorage.getItem('lang') || 'vi'
  config.headers['Accept-Language'] = lang
  return config
})

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean
}

let refreshPromise: Promise<AuthTokensRes> | null = null

async function requestTokenRefresh(): Promise<AuthTokensRes> {
  const refreshToken = localStorage.getItem('refreshToken')
  if (!refreshToken) {
    throw new Error('Missing refresh token')
  }
  const response = await axios.post<AuthTokensRes>(
    `${API_BASE_URL}/auth/refresh-token`,
    { refreshToken },
    { headers: { 'Content-Type': 'application/json' } }
  )
  const { accessToken, refreshToken: nextRefreshToken } = response.data
  localStorage.setItem('accessToken', accessToken)
  localStorage.setItem('refreshToken', nextRefreshToken)
  window.dispatchEvent(new CustomEvent(AUTH_TOKEN_REFRESHED_EVENT))
  return response.data
}

http.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as RetryableRequestConfig | undefined
    const status = error.response?.status
    const url = originalRequest?.url ?? ''
    const shouldSkip = SKIP_REFRESH_PATHS.some((p) => url.includes(p))

    if (status === 401 && originalRequest && !originalRequest._retry && !shouldSkip) {
      const hasRefresh = Boolean(localStorage.getItem('refreshToken'))
      if (!hasRefresh) {
        localStorage.removeItem('accessToken')
        window.dispatchEvent(new CustomEvent(AUTH_LOGOUT_EVENT))
        return Promise.reject(error)
      }

      originalRequest._retry = true
      try {
        if (!refreshPromise) {
          refreshPromise = requestTokenRefresh().finally(() => {
            refreshPromise = null
          })
        }
        const tokens = await refreshPromise
        originalRequest.headers.Authorization = `Bearer ${tokens.accessToken}`
        return http(originalRequest)
      } catch (refreshError) {
        localStorage.removeItem('accessToken')
        localStorage.removeItem('refreshToken')
        window.dispatchEvent(new CustomEvent(AUTH_LOGOUT_EVENT))
        return Promise.reject(refreshError)
      }
    }

    return Promise.reject(error)
  }
)

export default http
