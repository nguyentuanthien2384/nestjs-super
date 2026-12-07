import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import http, { AUTH_LOGOUT_EVENT } from '../lib/http'
import type { LangCode, UserProfile } from '../types/api'

interface AuthContextValue {
  user: UserProfile | null
  isAuthenticated: boolean
  isLoading: boolean
  lang: LangCode
  setLang: (next: LangCode) => void
  refreshProfile: () => Promise<UserProfile | null>
  setTokens: (accessToken: string, refreshToken: string) => Promise<UserProfile | null>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

function readInitialLang(): LangCode {
  return localStorage.getItem('lang') === 'en' ? 'en' : 'vi'
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null)
  const [hasToken, setHasToken] = useState<boolean>(() => Boolean(localStorage.getItem('accessToken')))
  const [isLoading, setIsLoading] = useState<boolean>(() => Boolean(localStorage.getItem('accessToken')))
  const [lang, setLangState] = useState<LangCode>(readInitialLang)

  const setLang = useCallback((next: LangCode) => {
    localStorage.setItem('lang', next)
    setLangState(next)
  }, [])

  useEffect(() => {
    document.documentElement.lang = lang
    document.title = lang === 'en' ? 'Nopiko Ecom — Online Shopping' : 'Nopiko Ecom — Mua sắm trực tuyến'
  }, [lang])

  const refreshProfile = useCallback(async (): Promise<UserProfile | null> => {
    const token = localStorage.getItem('accessToken')
    if (!token) {
      setUser(null)
      setHasToken(false)
      setIsLoading(false)
      return null
    }
    setIsLoading(true)
    try {
      const res = await http.get<UserProfile>('/profile')
      setUser(res.data)
      setHasToken(true)
      return res.data
    } catch {
      const stillHasToken = Boolean(localStorage.getItem('accessToken'))
      setHasToken(stillHasToken)
      if (!stillHasToken) {
        setUser(null)
      }
      return null
    } finally {
      setIsLoading(false)
    }
  }, [])

  const setTokens = useCallback(
    async (accessToken: string, refreshToken: string): Promise<UserProfile | null> => {
      localStorage.setItem('accessToken', accessToken)
      localStorage.setItem('refreshToken', refreshToken)
      setHasToken(true)
      return refreshProfile()
    },
    [refreshProfile]
  )

  const logout = useCallback(async () => {
    const refreshToken = localStorage.getItem('refreshToken')
    try {
      if (refreshToken) {
        await http.post('/auth/logout', { refreshToken })
      }
    } catch {
      // Clear local session regardless of server logout result
    } finally {
      localStorage.removeItem('accessToken')
      localStorage.removeItem('refreshToken')
      setUser(null)
      setHasToken(false)
    }
  }, [])

  useEffect(() => {
    if (localStorage.getItem('accessToken')) {
      void refreshProfile()
    }
  }, [refreshProfile])

  useEffect(() => {
    const handleForcedLogout = () => {
      setUser(null)
      setHasToken(false)
      setIsLoading(false)
    }
    window.addEventListener(AUTH_LOGOUT_EVENT, handleForcedLogout)
    return () => window.removeEventListener(AUTH_LOGOUT_EVENT, handleForcedLogout)
  }, [])

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: hasToken,
        isLoading,
        lang,
        setLang,
        refreshProfile,
        setTokens,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider')
  }
  return ctx
}
