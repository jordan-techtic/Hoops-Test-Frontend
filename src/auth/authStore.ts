import { create } from 'zustand'
import { apiRequest, loginWithPassword, logoutLocal } from '../api/client'
import { previewAuthStatus, previewTokens } from '../api/previewData'
import type { AuthStatusResponse } from '../api/types'
import { isDesignPreview } from '../config/env'
import { readAccessToken, writeTokens } from './tokenStorage'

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
    if (isDesignPreview()) {
      writeTokens(previewTokens.access, previewTokens.refresh)
      set({ status: 'authenticated', user: previewAuthStatus })
      return
    }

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