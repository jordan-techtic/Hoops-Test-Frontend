import { isDesignPreview } from '../config/env'
import { useAuthStore } from './authStore'

export function hasManageUsersPermission(): boolean {
  if (isDesignPreview()) {
    return true
  }
  return useAuthStore.getState().canManageUsers
}

export function useManageUsersPermission(): boolean {
  const canManageUsers = useAuthStore((state) => state.canManageUsers)
  if (isDesignPreview()) {
    return true
  }
  return canManageUsers
}