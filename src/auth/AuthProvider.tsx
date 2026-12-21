import { type ReactNode, useEffect } from 'react'
import { useAuthStore } from './authStore'

type AuthProviderProps = {
  children: ReactNode
}

export function AuthProvider({ children }: AuthProviderProps) {
  const bootstrap = useAuthStore((state) => state.bootstrap)
  const status = useAuthStore((state) => state.status)
  const permissionsResolved = useAuthStore((state) => state.permissionsResolved)
  const refreshManageUsersPermission = useAuthStore((state) => state.refreshManageUsersPermission)
  const userId = useAuthStore((state) => state.user?.user_id ?? null)

  useEffect(() => {
    void bootstrap()
  }, [bootstrap])

  useEffect(() => {
    if (status !== 'authenticated' || permissionsResolved) {
      return
    }
    void refreshManageUsersPermission()
  }, [status, userId, permissionsResolved, refreshManageUsersPermission])

  return children
}