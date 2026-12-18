import { type ReactNode, useEffect, useRef } from 'react'
import { useAuthStore } from './authStore'

type AuthProviderProps = {
  children: ReactNode
}

export function AuthProvider({ children }: AuthProviderProps) {
  const bootstrap = useAuthStore((state) => state.bootstrap)
  const status = useAuthStore((state) => state.status)
  const permissionsResolved = useAuthStore((state) => state.permissionsResolved)
  const refreshManageUsersPermission = useAuthStore((state) => state.refreshManageUsersPermission)
  const permissionRetryStarted = useRef(false)

  useEffect(() => {
    void bootstrap()
  }, [bootstrap])

  useEffect(() => {
    if (status !== 'authenticated' || permissionsResolved || permissionRetryStarted.current) {
      return
    }
    permissionRetryStarted.current = true
    void refreshManageUsersPermission()
  }, [status, permissionsResolved, refreshManageUsersPermission])

  return children
}