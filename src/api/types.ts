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

export type CalendarMoney = {
  amount: string
  currency: string
}

export type CalendarConversionMetric = {
  value: string
  unit: string
}

export type CalendarActivityDetailFields = {
  event: string | null
  event_cover_url: string | null
  description: string | null
  subject_line?: string | null
  preview_text?: string | null
  integration?: string | null
  klaviyo_campaign_id?: string | null
  list_segment?: string | null
  template?: string | null
  send_type?: string | null
  ab_testing: string | null
  disabled: boolean | null
  active_subscribers: number | null
  estimated_recipients: number | null
  estimated_revenue: CalendarMoney | null
  conversion_metric: CalendarConversionMetric | null
}

export type CalendarActivityDetailResponse = {
  id: string
  title: string
  start_date: string
  end_date: string | null
  campaign_code: string
  activity_type: CalendarActivityType
  detail: CalendarActivityDetailFields
}

export type HolidayRow = {
  id: number
  name: string
  start_date: string
  end_date: string
  status: boolean
}

export type HolidaysListResponse = {
  results: HolidayRow[]
  page: number
  page_size: number
  total: number
}

export type HolidaysListQuery = {
  search?: string
  page?: number
}

export type HolidayCreateBody = {
  name: string
  start_date: string
  end_date: string
}

export type HolidayPatchBody = {
  name?: string
  start_date?: string
  end_date?: string
  status?: boolean
}

export type HolidayStatusPatchBody = {
  status: boolean
}

export type HolidayStatusPatchResponse = {
  id: number
  status: boolean
}

export type HolidayImportResponse = {
  imported_count: number
}

export type HolidayImportRowError = {
  row: number
  field: string
  message: string
}

export type CategoryRow = {
  id: number
  name: string
  description: string
  status: boolean
  created_date: string
}

export type CategoriesListResponse = {
  results: CategoryRow[]
  page: number
  page_size: number
  total: number
}

export type CategoriesListQuery = {
  search?: string
  page?: number
  active_only?: boolean
}

export type CategoryCreateBody = {
  name: string
  description?: string
}

export type CategoryPatchBody = {
  name?: string
  description?: string
  status?: boolean
}

export type CategoryStatusPatchBody = {
  status: boolean
}

export type CategoryStatusPatchResponse = {
  id: number
  status: boolean
}

export type ActivityTypeCategory = {
  id: number
  name: string
}

export type ActivityTypeRow = {
  id: number
  name: string
  description: string | null
  icon: string | null
  color: string | null
  category_id: number | null
  category: ActivityTypeCategory | null
  status: boolean
  created_date: string | null
}

export type ActivityTypesListResponse = {
  results: ActivityTypeRow[]
  page: number
  page_size: number
  total: number
}

export type ActivityTypesListQuery = {
  search?: string
  page?: number
}

export type ActivityTypeCreateBody = {
  name: string
  description: string
  icon: string
  color: string
  category_id: number
}

export type ActivityTypePatchBody = {
  name?: string
  description?: string
  icon?: string
  color?: string
  category_id?: number
  status?: boolean
}

export type ActivityTypeStatusPatchBody = {
  status: boolean
}

export type ActivityTypeStatusPatchResponse = {
  id: number
  status: boolean
}