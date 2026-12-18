export type ApiErrorBody = {
  detail: string
  code: string
}

export type HealthResponse = {
  status: 'healthy' | 'degraded'
  database: 'ok' | 'unavailable'
}

export type TokenPairResponse = {
  access: string
  refresh: string
}

export type TokenRefreshResponse = {
  access: string
}

export type AuthStatusResponse = {
  authenticated: boolean
  user_id: number
  username: string
}

export type OrganizationAccess = {
  name: string
}

export type UserProfile = {
  first_name: string
  last_name: string
  email: string
  phone: string
  role: string
  bio: string
  avatar_url: string | null
  organization_access: OrganizationAccess[]
  updated_at: string | null
}

export type UserProfileUpdate = {
  first_name?: string
  last_name?: string
  email?: string
  phone?: string
  role?: string
  bio?: string
}

export type PasswordChangeRequest = {
  current_password: string
  new_password: string
  confirm_password: string
}

export type PasswordChangeResponse = {
  detail: string
}

export type PasswordLastUpdatedResponse = {
  last_changed_at: string | null
}

export type ManageUserStatus = 'active' | 'inactive'

export type ManageUserRow = {
  id: number
  first_name: string
  last_name: string
  email: string
  role: string
  status: ManageUserStatus
  last_active_at: string | null
}

export type ManageUsersFilterOptions = {
  roles: string[]
  statuses: ManageUserStatus[]
}

export type ManageUsersListResponse = {
  results: ManageUserRow[]
  total: number
  page: number
  page_size: number
  filter_options: ManageUsersFilterOptions
}

export type UserInvitationResponse = {
  id: number
  email: string
  access: string
  status: string
}

export type UserStatusChangeResponse = {
  id: number
  status: ManageUserStatus
}