import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import {
  AlertCircle,
  ArrowLeft,
  Copy,
  Info,
  Loader2,
  MessageCircle,
  Send,
  Store,
  Trash2,
  UserPlus
} from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useRealtime } from '../contexts/RealtimeContext'
import { useToast } from '../contexts/ToastContext'
import { formatDate, getInitials } from '../lib/format'
import http from '../lib/http'
import { useI18n } from '../lib/i18n'
import type { AdminUser, PaginatedRes } from '../types/api'

export default function ChatPage() {
  const { user } = useAuth()
  const { lang, t } = useI18n()
  const toast = useToast()
  const {
    chatConnected,
    threads,
    ensureThread,
    markThreadRead,
    clearThread,
    setActivePeerId,
    sendMessage
  } = useRealtime()
  const [searchParams, setSearchParams] = useSearchParams()

  const toParam = Number(searchParams.get('to'))
  const nameParam = searchParams.get('name')?.trim() || undefined

  const [selectedPeerId, setSelectedPeerId] = useState<number | null>(() =>
    Number.isInteger(toParam) && toParam > 0 && toParam !== user?.id ? toParam : null
  )
  const [recipientInput, setRecipientInput] = useState('')
  const [recipientNameInput, setRecipientNameInput] = useState('')
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [availableUsers, setAvailableUsers] = useState<AdminUser[]>([])
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const canListUsers = Boolean(
    user &&
      (user.role.name === 'ADMIN' ||
        user.role.permissions.some((p) => p.method === 'GET' && p.path === '/users'))
  )

  useEffect(() => {
    if (!canListUsers || !user?.id) return
    let active = true
    http
      .get<PaginatedRes<AdminUser>>('/users', { params: { page: 1, limit: 100 } })
      .then((res) => {
        if (!active) return
        setAvailableUsers(res.data.data.filter((u) => u.id !== user.id))
      })
      .catch(() => {
        // Non-blocking: user ID input remains available
      })
    return () => {
      active = false
    }
  }, [canListUsers, user?.id])

  // Open thread directly when ?to=<userId>&name=<label> is present
  useEffect(() => {
    if (!Number.isInteger(toParam) || toParam <= 0) return
    if (user?.id && toParam === user.id) {
      toast.warning(t('chat.selfError'))
      return
    }
    ensureThread(toParam, nameParam)
    setSelectedPeerId(toParam)
    markThreadRead(toParam)
  }, [toParam, nameParam, user?.id, ensureThread, markThreadRead, toast, t])

  // Sync activePeerId so RealtimeContext suppresses unread count for open thread
  useEffect(() => {
    setActivePeerId(selectedPeerId)
    if (selectedPeerId !== null) {
      markThreadRead(selectedPeerId)
    }
  }, [selectedPeerId, setActivePeerId, markThreadRead])

  useEffect(() => {
    return () => setActivePeerId(null)
  }, [setActivePeerId])

  const sortedThreads = useMemo(
    () => [...threads].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()),
    [threads]
  )

  const activeThread = useMemo(
    () => sortedThreads.find((th) => th.peerId === selectedPeerId) ?? null,
    [sortedThreads, selectedPeerId]
  )

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [activeThread?.messages.length, selectedPeerId])

  const selectThread = (peerId: number) => {
    setSelectedPeerId(peerId)
    markThreadRead(peerId)
    const next = new URLSearchParams(searchParams)
    next.set('to', String(peerId))
    next.delete('name')
    setSearchParams(next, { replace: true })
  }

  const handleStartNewChat = (e: FormEvent) => {
    e.preventDefault()
    const targetId = Number(recipientInput.trim())
    if (!Number.isInteger(targetId) || targetId <= 0) {
      toast.warning(t('chat.invalidIdError'))
      return
    }
    if (user?.id && targetId === user.id) {
      toast.warning(t('chat.selfError'))
      return
    }
    const cleanLabel = recipientNameInput.trim() || undefined
    ensureThread(targetId, cleanLabel)
    setSelectedPeerId(targetId)
    markThreadRead(targetId)
    setRecipientInput('')
    setRecipientNameInput('')
    const next = new URLSearchParams()
    next.set('to', String(targetId))
    if (cleanLabel) next.set('name', cleanLabel)
    setSearchParams(next, { replace: true })
  }

  const handleSend = async () => {
    if (selectedPeerId === null || sending) return
    const text = draft.trim()
    if (!text) return
    if (!chatConnected) {
      toast.warning(t('chat.offlineError'))
      return
    }
    setSending(true)
    try {
      const ok = await sendMessage(selectedPeerId, text, activeThread?.peerName)
      setDraft('')
      if (!ok) {
        toast.error(t('chat.offlineError'))
      }
    } finally {
      setSending(false)
    }
  }

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault()
    void handleSend()
  }

  const handleTextareaKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing) return
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      void handleSend()
    }
  }

  const copyMyId = async () => {
    if (!user?.id) return
    try {
      await navigator.clipboard.writeText(String(user.id))
      toast.success(t('common.copied', { text: `#${user.id}` }))
    } catch {
      toast.error(t('common.copyFailed'))
    }
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-extrabold tracking-tight text-stone-900">
            <MessageCircle className="h-6 w-6 text-orange-600" />
            {t('chat.title')}
          </h1>
          <p className="mt-0.5 text-sm text-stone-500">{t('chat.subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {user && (
            <button
              type="button"
              onClick={() => void copyMyId()}
              className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 font-mono text-xs font-semibold text-stone-700 transition hover:border-orange-300 hover:text-orange-700"
            >
              <span>{t('chat.yourId', { id: user.id })}</span>
              <Copy className="h-3 w-3" />
            </button>
          )}
          <span
            className={`inline-flex h-8 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold ring-1 ${
              chatConnected
                ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20'
                : 'bg-amber-50 text-amber-800 ring-amber-600/20'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                chatConnected ? 'bg-emerald-500' : 'bg-amber-500 animate-pulse'
              }`}
            />
            {chatConnected ? t('realtime.connected') : t('realtime.reconnecting')}
          </span>
        </div>
      </div>

      {/* Honest realtime notice */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-stone-200/80 bg-white px-4 py-3 text-xs text-stone-600">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-orange-600" />
        <p>{t('chat.realtimeNotice')}</p>
      </div>

      {/* Split Workspace */}
      <div className="grid min-h-[540px] grid-cols-1 overflow-hidden rounded-3xl border border-stone-200/80 bg-white lg:grid-cols-12">
        {/* Left Sidebar */}
        <aside
          className={`flex flex-col border-stone-100 lg:col-span-4 lg:border-r ${
            selectedPeerId !== null ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {/* Start new conversation */}
          <form onSubmit={handleStartNewChat} className="space-y-2.5 border-b border-stone-100 p-4">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-stone-500">
              <UserPlus className="h-3.5 w-3.5 text-orange-600" />
              {t('chat.newChatTitle')}
            </p>
            {availableUsers.length > 0 && (
              <select
                value=""
                onChange={(e) => {
                  const chosenId = Number(e.target.value)
                  const chosen = availableUsers.find((u) => u.id === chosenId)
                  if (!chosen) return
                  ensureThread(chosen.id, chosen.name)
                  selectThread(chosen.id)
                }}
                className="h-9 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs font-medium text-stone-700 focus:border-orange-500 focus:bg-white focus:outline-none"
              >
                <option value="">{t('chat.pickUserLabel')}…</option>
                {availableUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    #{u.id} · {u.name} ({u.role.name})
                  </option>
                ))}
              </select>
            )}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                type="number"
                min={1}
                value={recipientInput}
                onChange={(e) => setRecipientInput(e.target.value)}
                placeholder={t('chat.recipientIdPlaceholder')}
                className="h-9 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs text-stone-900 focus:border-orange-500 focus:bg-white focus:outline-none"
              />
              <input
                type="text"
                maxLength={100}
                value={recipientNameInput}
                onChange={(e) => setRecipientNameInput(e.target.value)}
                placeholder={t('chat.recipientNamePlaceholder')}
                className="h-9 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs text-stone-900 focus:border-orange-500 focus:bg-white focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-stone-900 px-3 text-xs font-bold text-white transition hover:bg-orange-600"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              {t('chat.startChat')}
            </button>
          </form>

          {/* Threads list */}
          <div className="flex-1 overflow-y-auto divide-y divide-stone-100">
            {sortedThreads.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
                <MessageCircle className="h-8 w-8 text-stone-300" />
                <p className="text-xs font-medium text-stone-500">{t('chat.emptyThreads')}</p>
              </div>
            ) : (
              sortedThreads.map((thread) => {
                const active = thread.peerId === selectedPeerId
                const lastMsg = thread.messages[thread.messages.length - 1]
                const displayName = thread.peerName || `#${thread.peerId}`
                return (
                  <button
                    key={thread.peerId}
                    type="button"
                    onClick={() => selectThread(thread.peerId)}
                    className={`flex w-full items-center gap-3 px-4 py-3 text-left transition ${
                      active ? 'bg-orange-50/80' : 'hover:bg-stone-50'
                    }`}
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-100 text-xs font-bold text-orange-700">
                      {getInitials(thread.peerName ?? `U${thread.peerId}`)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-bold text-stone-900">
                          {displayName}
                          {thread.peerName && (
                            <span className="ml-1.5 font-mono text-[11px] font-normal text-stone-400">
                              #{thread.peerId}
                            </span>
                          )}
                        </p>
                        {thread.unreadCount > 0 && (
                          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-orange-600 px-1.5 text-[10px] font-bold text-white">
                            {thread.unreadCount > 99 ? '99+' : thread.unreadCount}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-stone-500">
                        {lastMsg ? lastMsg.content : t('chat.emptyMessages')}
                      </p>
                    </div>
                  </button>
                )
              })
            )}
          </div>
        </aside>

        {/* Right Chat Pane */}
        <section
          className={`flex flex-col lg:col-span-8 ${
            selectedPeerId === null ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {selectedPeerId === null ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-50 text-orange-600">
                <MessageCircle className="h-7 w-7" />
              </div>
              <p className="max-w-sm text-sm font-medium text-stone-500">{t('chat.emptySelect')}</p>
            </div>
          ) : (
            <>
              {/* Thread Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 bg-stone-50/70 px-4 py-3 sm:px-5">
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setSelectedPeerId(null)}
                    className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-700 lg:hidden"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    {t('chat.backToList')}
                  </button>
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-100 text-xs font-bold text-orange-700">
                    {getInitials(activeThread?.peerName ?? `U${selectedPeerId}`)}
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-stone-900">
                      {activeThread?.peerName ?? `User #${selectedPeerId}`}
                    </h2>
                    <p className="font-mono text-[11px] text-stone-400">ID #{selectedPeerId}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Link
                    to={`/?createdById=${selectedPeerId}${
                      activeThread?.peerName
                        ? `&shopName=${encodeURIComponent(activeThread.peerName)}`
                        : ''
                    }`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 transition hover:border-orange-300 hover:text-orange-700"
                  >
                    <Store className="h-3.5 w-3.5 text-orange-600" />
                    {t('chat.viewShopProducts')}
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      clearThread(selectedPeerId)
                      setSelectedPeerId(null)
                    }}
                    title={t('chat.clearLocal')}
                    className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">{t('chat.clearLocal')}</span>
                  </button>
                </div>
              </div>

              {/* Messages */}
              <div className="flex-1 space-y-3 overflow-y-auto bg-[#F7F6F3]/60 p-4 sm:p-5">
                {!activeThread || activeThread.messages.length === 0 ? (
                  <div className="flex h-full min-h-60 items-center justify-center text-center text-xs text-stone-400">
                    {t('chat.emptyMessages')}
                  </div>
                ) : (
                  activeThread.messages.map((msg) => {
                    const isMine = msg.fromUserId === user?.id
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[78%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-xs ${
                            isMine
                              ? msg.status === 'failed'
                                ? 'bg-red-50 text-red-900 ring-1 ring-red-200'
                                : 'bg-orange-600 text-white'
                              : 'border border-stone-200/80 bg-white text-stone-800'
                          }`}
                        >
                          <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                        </div>
                        <div className="mt-1 flex items-center gap-1.5 text-[10px] text-stone-400">
                          <span>{formatDate(msg.createdAt, true, lang)}</span>
                          {isMine && msg.status === 'failed' && (
                            <span className="inline-flex items-center gap-0.5 font-semibold text-red-600">
                              <AlertCircle className="h-3 w-3" />
                              {t('chat.failedTag')}
                            </span>
                          )}
                        </div>
                      </div>
                    )
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Composer */}
              <form
                onSubmit={handleFormSubmit}
                className="flex items-end gap-2 border-t border-stone-100 bg-white p-3.5 sm:p-4"
              >
                <textarea
                  rows={1}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={handleTextareaKeyDown}
                  placeholder={t('chat.inputPlaceholder')}
                  className="max-h-28 min-h-10 flex-1 resize-none rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-sm text-stone-900 focus:border-orange-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/15"
                />
                <button
                  type="submit"
                  disabled={sending || !draft.trim() || !chatConnected}
                  className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-orange-600 px-4 text-xs font-bold text-white shadow-xs transition hover:bg-orange-700 disabled:opacity-50"
                >
                  {sending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  <span>{sending ? t('chat.sending') : t('chat.send')}</span>
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  )
}

