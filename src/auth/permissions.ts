import { isDesignPreview } from '../config/env'

export function hasManageUsersPermission(): boolean {
  return isDesignPreview()
}