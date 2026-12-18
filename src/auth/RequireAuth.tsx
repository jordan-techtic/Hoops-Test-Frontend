import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { isDesignPreview } from '../config/env'
import { useAuthStore } from './authStore'

type RequireAuthProps = {
  children: ReactNode
}

export function RequireAuth({ children }: RequireAuthProps) {
  const status = useAuthStore((state) => state.status)
  const location = useLocation()

  if (isDesignPreview()) {
    return children
  }

  if (status === 'unknown') {
    return (
      <p className="app-shell__loading" aria-live="polite">
        Checking session…
      </p>
    )
  }

  if (status === 'unauthenticated') {
    return <Navigate to="/sign-in" replace state={{ from: location.pathname }} />
  }

  return children
}