import { create } from 'zustand'
import {
  apiRequest,
  getAuthSessionGeneration,
  loginWithPassword,
  logoutLocal,
  registerSessionInvalidatedListener,
} from '../api/client'
import { ApiError } from '../api/errors'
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
  permissionsProbeError: boolean
  bootstrap: () => Promise<void>
  signIn: (username: string, password: string) => Promise<void>
  signOut: () => void
  refreshManageUsersPermission: () => Promise<void>
  retryPermissionProbe: () => Promise<void>
}

async function resolveManageUsersPermission(): Promise<boolean> {
  if (isDesignPreview()) {
    return true
  }
  return probeManageUsersAccess()
}

function applyAuthenticatedIfCurrent(
  generation: number,
  partial: {
    user: AuthStatusResponse
    canManageUsers: boolean
    permissionsResolved: boolean
  },
  set: (state: Partial<AuthStore>) => void,
): void {
  if (generation !== getAuthSessionGeneration()) {
    return
  }
  if (!readAccessToken()) {
    set({
      status: 'unauthenticated',
      user: null,
      canManageUsers: false,
      permissionsResolved: true,
      permissionsProbeError: false,
    })
    return
  }
  set({
    status: 'authenticated',
    user: partial.user,
    canManageUsers: partial.canManageUsers,
    permissionsResolved: partial.permissionsResolved,
    permissionsProbeError: false,
  })
}

export const useAuthStore = create<AuthStore>((set) => ({
  status: 'unknown',
  user: null,
  canManageUsers: false,
  permissionsResolved: false,
  permissionsProbeError: false,

  async bootstrap() {
    if (isDesignPreview()) {
      writeTokens(previewTokens.access, previewTokens.refresh)
      set({
        status: 'authenticated',
        user: previewAuthStatus,
        canManageUsers: true,
        permissionsResolved: true,
        permissionsProbeError: false,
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
        permissionsProbeError: false,
      })
      return
    }

    const generation = getAuthSessionGeneration()

    try {
      const user = await apiRequest<AuthStatusResponse>('/auth/status/', { method: 'GET' })
      if (generation !== getAuthSessionGeneration() || !readAccessToken()) {
        return
      }

      try {
        const canManageUsers = await resolveManageUsersPermission()
        applyAuthenticatedIfCurrent(
          generation,
          { user, canManageUsers, permissionsResolved: true },
          set,
        )
      } catch (error: unknown) {
        if (generation !== getAuthSessionGeneration() || !readAccessToken()) {
          return
        }
        if (error instanceof ApiError && error.status === 401) {
          logoutLocal()
          set({
            status: 'unauthenticated',
            user: null,
            canManageUsers: false,
            permissionsResolved: true,
          })
          return
        }
        applyAuthenticatedIfCurrent(
          generation,
          { user, canManageUsers: false, permissionsResolved: false },
          set,
        )
        set({ permissionsProbeError: true })
      }
    } catch {
      if (generation !== getAuthSessionGeneration()) {
        return
      }
      logoutLocal()
      set({
        status: 'unauthenticated',
        user: null,
        canManageUsers: false,
        permissionsResolved: true,
        permissionsProbeError: false,
      })
    }
  },

  async signIn(username, password) {
    await loginWithPassword(username, password)
    const generation = getAuthSessionGeneration()

    try {
      const user = await apiRequest<AuthStatusResponse>('/auth/status/', { method: 'GET' })
      if (generation !== getAuthSessionGeneration() || !readAccessToken()) {
        return
      }

      try {
        const canManageUsers = await resolveManageUsersPermission()
        applyAuthenticatedIfCurrent(
          generation,
          { user, canManageUsers, permissionsResolved: true },
          set,
        )
      } catch (error: unknown) {
        if (generation !== getAuthSessionGeneration() || !readAccessToken()) {
          return
        }
        if (error instanceof ApiError && error.status === 401) {
          logoutLocal()
          set({
            status: 'unauthenticated',
            user: null,
            canManageUsers: false,
            permissionsResolved: true,
          })
          return
        }
        applyAuthenticatedIfCurrent(
          generation,
          { user, canManageUsers: false, permissionsResolved: false },
          set,
        )
        set({ permissionsProbeError: true })
      }
    } catch (error: unknown) {
      if (generation === getAuthSessionGeneration()) {
        logoutLocal()
        set({
          status: 'unauthenticated',
          user: null,
          canManageUsers: false,
          permissionsResolved: true,
          permissionsProbeError: false,
        })
      }
      if (error instanceof ApiError) {
        throw error
      }
      throw new ApiError(401, 'Unable to confirm your session. Try signing in again.', 'not_authenticated')
    }
  },

  signOut() {
    logoutLocal()
    set({
      status: 'unauthenticated',
      user: null,
      canManageUsers: false,
      permissionsResolved: true,
      permissionsProbeError: false,
    })
  },

  async refreshManageUsersPermission() {
    const generation = getAuthSessionGeneration()
    if (!readAccessToken()) {
      return
    }

    try {
      const canManageUsers = await resolveManageUsersPermission()
      if (generation !== getAuthSessionGeneration() || !readAccessToken()) {
        return
      }
      set({ canManageUsers, permissionsResolved: true, permissionsProbeError: false })
    } catch {
      if (generation !== getAuthSessionGeneration() || !readAccessToken()) {
        return
      }
      set({ permissionsResolved: false, canManageUsers: false, permissionsProbeError: true })
    }
  },

  async retryPermissionProbe() {
    set({ permissionsProbeError: false })
    await useAuthStore.getState().refreshManageUsersPermission()
  },
}))

registerSessionInvalidatedListener(() => {
  useAuthStore.setState({
    status: 'unauthenticated',
    user: null,
    canManageUsers: false,
    permissionsResolved: true,
    permissionsProbeError: false,
  })
})