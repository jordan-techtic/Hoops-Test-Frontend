import { create } from 'zustand'
import { apiRequest, loginWithPassword, logoutLocal } from '../api/client'
import type { AuthStatusResponse } from '../api/types'
import { readAccessToken } from './tokenStorage'

export type AuthStatus = 'unknown' | 'authenticated' | 'unauthenticated'

type AuthStore = {
  status: AuthStatus
  user: AuthStatusResponse | null
  bootstrap: () => Promise<void>
  signIn: (username: string, password: string) => Promise<void>
  signOut: () => void
}

export const useAuthStore = create<AuthStore>((set) => ({
  status: 'unknown',
  user: null,

  async bootstrap() {
    const token = readAccessToken()
    if (!token) {
      set({ status: 'unauthenticated', user: null })
      return
    }

    try {
      const user = await apiRequest<AuthStatusResponse>('/auth/status/', { method: 'GET' })
      set({ status: 'authenticated', user })
    } catch {
      logoutLocal()
      set({ status: 'unauthenticated', user: null })
    }
  },

  async signIn(username, password) {
    await loginWithPassword(username, password)
    const user = await apiRequest<AuthStatusResponse>('/auth/status/', { method: 'GET' })
    set({ status: 'authenticated', user })
  },

  signOut() {
    logoutLocal()
    set({ status: 'unauthenticated', user: null })
  },
}))