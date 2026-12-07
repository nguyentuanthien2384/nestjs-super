import { io, type Socket } from 'socket.io-client'
import { API_BASE_URL } from './http'

export type SocketNamespace = 'payment' | 'chat'

export function getSocketNamespaceUrl(namespace: SocketNamespace): string {
  if (/^https?:\/\//i.test(API_BASE_URL)) {
    return `${new URL(API_BASE_URL).origin}/${namespace}`
  }
  return `/${namespace}`
}

export function createAuthedSocket(namespace: SocketNamespace): Socket {
  return io(getSocketNamespaceUrl(namespace), {
    path: '/socket.io',
    transports: ['websocket', 'polling'],
    autoConnect: true,
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 1500,
    reconnectionDelayMax: 10000,
    auth: (cb) => {
      cb({ token: localStorage.getItem('accessToken') ?? '' })
    }
  })
}

