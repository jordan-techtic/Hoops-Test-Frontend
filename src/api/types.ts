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

export type ManageUsersListQuery = {
  search?: string
  role?: string
  status?: ManageUserStatus
  page?: number
}

export type UserInvitationResponse = {
  id: number
  email: string
  access: string
  status: string
}

export type UserStatusPatchBody = {
  status: ManageUserStatus
}

export type UserStatusPatchResponse = {
  id: number
  status: ManageUserStatus
}

export type CalendarActivityType = 'content' | 'promotion' | 'focus'

export type CalendarActivity = {
  id: string
  title: string
  start_date: string
  end_date: string | null
  campaign_code: string
  activity_type: CalendarActivityType
}

export type CalendarActivitiesResponse = {
  count: number
  results: CalendarActivity[]
}

export type CalendarActivitiesQuery = {
  start: string
  end: string
  activity_type?: 'content'
}

export type CalendarObservance = {
  id: string
  name: string
  date: string
}

export type CalendarOverlay = {
  id: string
  label: string
  color: string
  start_date: string
  end_date: string
}

export type CalendarAnnotationsResponse = {
  observances: CalendarObservance[]
  overlays: CalendarOverlay[]
}

export type CalendarAnnotationsQuery = {
  start_date: string
  end_date: string
}

export type CalendarMoneyMetric = {
  amount: string
  currency: string
}

export type CalendarPercentMetric = {
  value: string
  unit: 'percent'
}

export type CalendarActivityDetailFields = {
  event: string | null
  event_cover_url: string | null
  description: string | null
  ab_testing: string | null
  disabled: string | null
  active_subscribers: number | null
  estimated_recipients: number | null
  estimated_revenue: CalendarMoneyMetric | null
  conversion_metric: CalendarPercentMetric | null
}

export type CalendarActivityDetailResponse = CalendarActivity & {
  detail: CalendarActivityDetailFields
}