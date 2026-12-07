import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode
} from 'react'
import type { Socket } from 'socket.io-client'
import { AUTH_TOKEN_REFRESHED_EVENT } from '../lib/http'
import { translate } from '../lib/i18n'
import { createAuthedSocket } from '../lib/socket'
import { useAuth } from './AuthContext'
import { useToast } from './ToastContext'

export interface ChatMessage {
  id: string
  fromUserId: number
  toUserId: number
  content: string
  createdAt: string
  status: 'sent' | 'failed'
}

export interface ChatThread {
  peerId: number
  peerName?: string
  unreadCount: number
  updatedAt: string
  messages: ChatMessage[]
}

interface RealtimeContextValue {
  paymentConnected: boolean
  chatConnected: boolean
  lastPaymentSuccessAt: number | null
  threads: ChatThread[]
  totalUnread: number
  ensureThread: (peerId: number, peerName?: string) => void
  markThreadRead: (peerId: number) => void
  clearThread: (peerId: number) => void
  setActivePeerId: (peerId: number | null) => void
  sendMessage: (toUserId: number, content: string, peerName?: string) => Promise<boolean>
}

const RealtimeContext = createContext<RealtimeContextValue | null>(null)

const MAX_STORED_MESSAGES_PER_THREAD = 200

function getStorageKey(userId: number): string {
  return `nopiko_chat_v1:${userId}`
}

function readStoredThreads(userId: number): ChatThread[] {
  try {
    const raw = localStorage.getItem(getStorageKey(userId))
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (item): item is ChatThread =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as ChatThread).peerId === 'number' &&
        Number.isInteger((item as ChatThread).peerId) &&
        (item as ChatThread).peerId > 0 &&
        Array.isArray((item as ChatThread).messages)
    )
  } catch {
    return []
  }
}

function writeStoredThreads(userId: number, threads: ChatThread[]) {
  try {
    const trimmed = threads.map((thread) => ({
      ...thread,
      messages: thread.messages.slice(-MAX_STORED_MESSAGES_PER_THREAD)
    }))
    localStorage.setItem(getStorageKey(userId), JSON.stringify(trimmed))
  } catch {
    // Ignore storage quota or private-browsing errors
  }
}

function makeMessageId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { user, isAuthenticated, lang } = useAuth()
  const toast = useToast()

  const [paymentConnected, setPaymentConnected] = useState(false)
  const [chatConnected, setChatConnected] = useState(false)
  const [lastPaymentSuccessAt, setLastPaymentSuccessAt] = useState<number | null>(null)
  const [threads, setThreads] = useState<ChatThread[]>([])

  const userId = user?.id ?? null
  const langRef = useRef(lang)
  const activePeerIdRef = useRef<number | null>(null)
  const paymentSocketRef = useRef<Socket | null>(null)
  const chatSocketRef = useRef<Socket | null>(null)

  useEffect(() => {
    langRef.current = lang
  }, [lang])

  // Load persisted threads per authenticated user
  useEffect(() => {
    if (!isAuthenticated || !userId) {
      setThreads([])
      return
    }
    setThreads(readStoredThreads(userId))
  }, [isAuthenticated, userId])

  // Persist threads on change
  useEffect(() => {
    if (!isAuthenticated || !userId) return
    writeStoredThreads(userId, threads)
  }, [isAuthenticated, userId, threads])

  const setActivePeerId = useCallback((peerId: number | null) => {
    activePeerIdRef.current = peerId
  }, [])

  const ensureThread = useCallback((peerId: number, peerName?: string) => {
    if (!Number.isInteger(peerId) || peerId <= 0) return
    const cleanName = peerName?.trim() || undefined
    setThreads((prev) => {
      const existing = prev.find((t) => t.peerId === peerId)
      if (existing) {
        if (!cleanName || existing.peerName === cleanName) return prev
        return prev.map((t) => (t.peerId === peerId ? { ...t, peerName: cleanName } : t))
      }
      return [
        {
          peerId,
          peerName: cleanName,
          unreadCount: 0,
          updatedAt: new Date().toISOString(),
          messages: []
        },
        ...prev
      ]
    })
  }, [])

  const markThreadRead = useCallback((peerId: number) => {
    setThreads((prev) => {
      const target = prev.find((t) => t.peerId === peerId)
      if (!target || target.unreadCount === 0) return prev
      return prev.map((t) => (t.peerId === peerId ? { ...t, unreadCount: 0 } : t))
    })
  }, [])

  const clearThread = useCallback((peerId: number) => {
    setThreads((prev) => prev.filter((t) => t.peerId !== peerId))
  }, [])

  // Connect Socket.IO namespaces (/payment and /chat) while authenticated
  useEffect(() => {
    if (!isAuthenticated || !userId) {
      setPaymentConnected(false)
      setChatConnected(false)
      return
    }

    const paymentSocket = createAuthedSocket('payment')
    const chatSocket = createAuthedSocket('chat')
    paymentSocketRef.current = paymentSocket
    chatSocketRef.current = chatSocket

    paymentSocket.on('connect', () => setPaymentConnected(true))
    paymentSocket.on('disconnect', () => setPaymentConnected(false))
    paymentSocket.on('connect_error', () => setPaymentConnected(false))
    paymentSocket.on('payment', (payload: { status?: string } | undefined) => {
      if (payload?.status === 'success') {
        setLastPaymentSuccessAt(Date.now())
        toast.success(translate(langRef.current, 'realtime.paymentSuccess'))
      }
    })

    chatSocket.on('connect', () => setChatConnected(true))
    chatSocket.on('disconnect', () => setChatConnected(false))
    chatSocket.on('connect_error', () => setChatConnected(false))
    chatSocket.on('receive-message', (payload: { fromUserId?: unknown; content?: unknown } | undefined) => {
      const fromUserId = payload?.fromUserId
      const content = payload?.content
      if (
        typeof fromUserId !== 'number' ||
        !Number.isInteger(fromUserId) ||
        fromUserId <= 0 ||
        typeof content !== 'string' ||
        content.length === 0
      ) {
        return
      }

      const nowIso = new Date().toISOString()
      const msg: ChatMessage = {
        id: makeMessageId(),
        fromUserId,
        toUserId: userId,
        content,
        createdAt: nowIso,
        status: 'sent'
      }

      const isCurrentlyViewing = activePeerIdRef.current === fromUserId
      setThreads((prev) => {
        const existing = prev.find((t) => t.peerId === fromUserId)
        if (existing) {
          const updated: ChatThread = {
            ...existing,
            unreadCount: isCurrentlyViewing ? 0 : existing.unreadCount + 1,
            updatedAt: nowIso,
            messages: [...existing.messages, msg]
          }
          return [updated, ...prev.filter((t) => t.peerId !== fromUserId)]
        }
        return [
          {
            peerId: fromUserId,
            unreadCount: isCurrentlyViewing ? 0 : 1,
            updatedAt: nowIso,
            messages: [msg]
          },
          ...prev
        ]
      })

      if (!isCurrentlyViewing) {
        const preview = content.length > 60 ? `${content.slice(0, 60)}…` : content
        toast.info(translate(langRef.current, 'chat.newMessageToast', { id: fromUserId, preview }))
      }
    })

    const handleTokenRefreshed = () => {
      if (paymentSocket.disconnected) paymentSocket.connect()
      if (chatSocket.disconnected) chatSocket.connect()
    }
    window.addEventListener(AUTH_TOKEN_REFRESHED_EVENT, handleTokenRefreshed)

    return () => {
      window.removeEventListener(AUTH_TOKEN_REFRESHED_EVENT, handleTokenRefreshed)
      paymentSocket.removeAllListeners()
      paymentSocket.disconnect()
      chatSocket.removeAllListeners()
      chatSocket.disconnect()
      paymentSocketRef.current = null
      chatSocketRef.current = null
      setPaymentConnected(false)
      setChatConnected(false)
    }
  }, [isAuthenticated, userId, toast])

  const sendMessage = useCallback(
    async (toUserId: number, content: string, peerName?: string): Promise<boolean> => {
      const trimmed = content.trim()
      if (
        !userId ||
        !Number.isInteger(toUserId) ||
        toUserId <= 0 ||
        toUserId === userId ||
        trimmed.length === 0
      ) {
        return false
      }

      const socket = chatSocketRef.current
      const cleanName = peerName?.trim() || undefined
      const nowIso = new Date().toISOString()

      const sent = await new Promise<boolean>((resolve) => {
        if (!socket || !socket.connected) {
          resolve(false)
          return
        }
        socket.timeout(5000).emit(
          'send-message',
          { toUserId, content: trimmed },
          (err: Error | null, res?: { sent?: boolean }) => {
            resolve(!err && Boolean(res?.sent))
          }
        )
      })

      const msg: ChatMessage = {
        id: makeMessageId(),
        fromUserId: userId,
        toUserId,
        content: trimmed,
        createdAt: nowIso,
        status: sent ? 'sent' : 'failed'
      }

      setThreads((prev) => {
        const existing = prev.find((t) => t.peerId === toUserId)
        if (existing) {
          const updated: ChatThread = {
            ...existing,
            peerName: cleanName ?? existing.peerName,
            unreadCount: 0,
            updatedAt: nowIso,
            messages: [...existing.messages, msg]
          }
          return [updated, ...prev.filter((t) => t.peerId !== toUserId)]
        }
        return [
          {
            peerId: toUserId,
            peerName: cleanName,
            unreadCount: 0,
            updatedAt: nowIso,
            messages: [msg]
          },
          ...prev
        ]
      })

      return sent
    },
    [userId]
  )

  const totalUnread = useMemo(
    () => threads.reduce((sum, thread) => sum + thread.unreadCount, 0),
    [threads]
  )

  const value = useMemo<RealtimeContextValue>(
    () => ({
      paymentConnected,
      chatConnected,
      lastPaymentSuccessAt,
      threads,
      totalUnread,
      ensureThread,
      markThreadRead,
      clearThread,
      setActivePeerId,
      sendMessage
    }),
    [
      paymentConnected,
      chatConnected,
      lastPaymentSuccessAt,
      threads,
      totalUnread,
      ensureThread,
      markThreadRead,
      clearThread,
      setActivePeerId,
      sendMessage
    ]
  )

  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>
}

export function useRealtime(): RealtimeContextValue {
  const ctx = useContext(RealtimeContext)
  if (!ctx) {
    throw new Error('useRealtime must be used inside RealtimeProvider')
  }
  return ctx
}

