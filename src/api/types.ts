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

export type ProfileResponse = {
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

export type ProfilePatchBody = {
  first_name?: string
  last_name?: string
  email?: string
  phone?: string
  role?: string
  bio?: string
}

export type PasswordChangeBody = {
  current_password: string
  new_password: string
  confirm_password: string
}

export type PasswordChangeResponse = {
  detail: string
  access: string
  refresh: string
}

export type PasswordLastUpdatedResponse = {
  last_changed_at: string | null
}