import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import http from '../lib/http'
import type { CartShopGroup, PaginatedRes } from '../types/api'
import { useAuth } from './AuthContext'

interface CartContextValue {
  groups: CartShopGroup[]
  totalItems: number
  totalQuantity: number
  isLoading: boolean
  fetchCart: () => Promise<void>
  addToCart: (skuId: number, quantity: number) => Promise<void>
  updateCartItem: (cartItemId: number, skuId: number, quantity: number) => Promise<void>
  removeCartItems: (cartItemIds: number[]) => Promise<void>
}

const CartContext = createContext<CartContextValue | null>(null)

export function CartProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated, lang } = useAuth()
  const [groups, setGroups] = useState<CartShopGroup[]>([])
  const [isLoading, setIsLoading] = useState(false)

  const fetchCart = useCallback(async () => {
    if (!localStorage.getItem('accessToken')) {
      setGroups([])
      return
    }
    setIsLoading(true)
    try {
      const res = await http.get<PaginatedRes<CartShopGroup>>('/cart', {
        params: { page: 1, limit: 50 }
      })
      setGroups(res.data.data)
    } catch {
      // Keep last known state on transient failure; 401 handled globally
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (isAuthenticated) {
      void fetchCart()
    } else {
      setGroups([])
    }
  }, [isAuthenticated, lang, fetchCart])

  const addToCart = useCallback(
    async (skuId: number, quantity: number) => {
      await http.post('/cart', { skuId, quantity })
      await fetchCart()
    },
    [fetchCart]
  )

  const updateCartItem = useCallback(
    async (cartItemId: number, skuId: number, quantity: number) => {
      await http.put(`/cart/${cartItemId}`, { skuId, quantity })
      await fetchCart()
    },
    [fetchCart]
  )

  const removeCartItems = useCallback(
    async (cartItemIds: number[]) => {
      if (cartItemIds.length === 0) return
      await http.post('/cart/delete', { cartItemIds })
      await fetchCart()
    },
    [fetchCart]
  )

  const { totalItems, totalQuantity } = useMemo(() => {
    let items = 0
    let qty = 0
    for (const group of groups) {
      items += group.cartItems.length
      for (const item of group.cartItems) {
        qty += item.quantity
      }
    }
    return { totalItems: items, totalQuantity: qty }
  }, [groups])

  return (
    <CartContext.Provider
      value={{
        groups,
        totalItems,
        totalQuantity,
        isLoading,
        fetchCart,
        addToCart,
        updateCartItem,
        removeCartItems
      }}
    >
      {children}
    </CartContext.Provider>
  )
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext)
  if (!ctx) {
    throw new Error('useCart must be used inside CartProvider')
  }
  return ctx
}
