import type { ReactNode } from 'react'
import { useAuthStore } from './authStore'
import { useManageUsersPermission } from './permissions'

type RequireManageUsersProps = {
  children: ReactNode
}

export function RequireManageUsers({ children }: RequireManageUsersProps) {
  const permissionsResolved = useAuthStore((state) => state.permissionsResolved)
  const canManage = useManageUsersPermission()

  if (!permissionsResolved) {
    return (
      <p className="app-shell__loading" aria-live="polite">
        Checking permissions…
      </p>
    )
  }

  if (!canManage) {
    return (
      <div className="manage-users-page manage-users-page--denied">
        <main className="manage-users-page__denied" aria-labelledby="mu-access-denied-heading">
          <h1 id="mu-access-denied-heading">Access restricted</h1>
          <p>You do not have permission to manage users.</p>
        </main>
      </div>
    )
  }

  return children
}