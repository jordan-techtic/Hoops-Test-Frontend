import { create } from 'zustand'
import {
  apiRequest,
  loginWithPassword,
  logoutLocal,
  registerSessionInvalidatedListener,
} from '../api/client'
import { probeManageUsersAccess } from '../api/manageUsers'
import { previewAuthStatus, previewTokens } from '../api/previewData'
import type { AuthStatusResponse } from '../api/types'
import { isDesignPreview } from '../config/env'
import { readAccessToken, writeTokens } from './tokenStorage'

export type AuthStatus = 'unknown' | 'authenticated' | 'unauthenticated'

type AuthStore = {
  status: AuthStatus
  user: AuthStatusResponse | null
  canManageUsers: boolean
  permissionsResolved: boolean
  bootstrap: () => Promise<void>
  signIn: (username: string, password: string) => Promise<void>
  signOut: () => void
  refreshManageUsersPermission: () => Promise<void>
}

async function resolveManageUsersPermission(): Promise<boolean> {
  if (isDesignPreview()) {
    return true
  }
  return probeManageUsersAccess()
}

export const useAuthStore = create<AuthStore>((set) => ({
  status: 'unknown',
  user: null,
  canManageUsers: false,
  permissionsResolved: false,

  async bootstrap() {
    if (isDesignPreview()) {
      writeTokens(previewTokens.access, previewTokens.refresh)
      set({
        status: 'authenticated',
        user: previewAuthStatus,
        canManageUsers: true,
        permissionsResolved: true,
      })
      return
    }

    const token = readAccessToken()
    if (!token) {
      set({
        status: 'unauthenticated',
        user: null,
        canManageUsers: false,
        permissionsResolved: true,
      })
      return
    }

    try {
      const user = await apiRequest<AuthStatusResponse>('/auth/status/', { method: 'GET' })
      const canManageUsers = await resolveManageUsersPermission()
      set({
        status: 'authenticated',
        user,
        canManageUsers,
        permissionsResolved: true,
      })
    } catch {
      logoutLocal()
      set({
        status: 'unauthenticated',
        user: null,
        canManageUsers: false,
        permissionsResolved: true,
      })
    }
  },

  async signIn(username, password) {
    await loginWithPassword(username, password)
    const user = await apiRequest<AuthStatusResponse>('/auth/status/', { method: 'GET' })
    const canManageUsers = await resolveManageUsersPermission()
    set({
      status: 'authenticated',
      user,
      canManageUsers,
      permissionsResolved: true,
    })
  },

  signOut() {
    logoutLocal()
    set({
      status: 'unauthenticated',
      user: null,
      canManageUsers: false,
      permissionsResolved: true,
    })
  },

  async refreshManageUsersPermission() {
    const canManageUsers = await resolveManageUsersPermission()
    set({ canManageUsers, permissionsResolved: true })
  },
}))

registerSessionInvalidatedListener(() => {
  useAuthStore.setState({
    status: 'unauthenticated',
    user: null,
    canManageUsers: false,
    permissionsResolved: true,
  })
})