import { ApiError } from './errors'
import {
  getPreviewCalendarActivities,
  getPreviewCalendarActivityDetail,
  getPreviewCalendarAnnotations,
} from './previewCalendarData'
import {
  applyPreviewProfilePatch,
  getPreviewManageUsersList,
  getPreviewPasswordLastUpdated,
  getPreviewProfile,
  previewAuthStatus,
  previewManageUserStatusPatch,
  previewPasswordChangeSuccess,
  previewRefresh,
  previewSubmitInvitation,
  previewTokens,
} from './previewData'
import type { ProfilePatchBody } from './types'

type PreviewRequest = {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
  body?: unknown
}

function stripQueryString(path: string): string {
  const queryIndex = path.indexOf('?')
  return queryIndex === -1 ? path : path.slice(0, queryIndex)
}

export { stripQueryString }

function normalizePath(path: string): string {
  const withoutQuery = stripQueryString(path)
  const withLeading = withoutQuery.startsWith('/') ? withoutQuery : `/${withoutQuery}`
  return withLeading.endsWith('/') ? withLeading : `${withLeading}/`
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

function handlePreviewProfilePatch(body: unknown) {
  if (!body || typeof body !== 'object') {
    throw new ApiError(400, 'Invalid JSON object.', 'invalid')
  }

  const patch = body as ProfilePatchBody
  const allowed = new Set(['first_name', 'last_name', 'email', 'phone', 'role', 'bio'])
  for (const key of Object.keys(patch)) {
    if (!allowed.has(key)) {
      throw new ApiError(400, `Unknown field: ${key}`, 'invalid')
    }
  }

  if (patch.email !== undefined) {
    const trimmed = patch.email.trim()
    if (!trimmed || !isValidEmail(trimmed)) {
      throw new ApiError(400, 'email: Enter a valid email address.', 'invalid')
    }
  }

  return applyPreviewProfilePatch(patch as Partial<ReturnType<typeof getPreviewProfile>>)
}

function handlePreviewPasswordChange(body: unknown) {
  if (!body || typeof body !== 'object') {
    throw new ApiError(400, 'Invalid JSON object.', 'invalid')
  }
  const data = body as Record<string, unknown>
  const current = typeof data.current_password === 'string' ? data.current_password : ''
  const next = typeof data.new_password === 'string' ? data.new_password : ''
  const confirm = typeof data.confirm_password === 'string' ? data.confirm_password : ''

  if (!current) {
    throw new ApiError(400, 'current_password: This field may not be blank.', 'invalid')
  }
  if (current !== 'password') {
    throw new ApiError(400, 'current_password: Incorrect password.', 'invalid')
  }
  if (!next) {
    throw new ApiError(400, 'new_password: This field may not be blank.', 'invalid')
  }
  if (next !== confirm) {
    throw new ApiError(400, 'confirm_password: Passwords do not match.', 'invalid')
  }

  return previewPasswordChangeSuccess()
}

export function resolvePreviewJson<T>(path: string, options: PreviewRequest): T | undefined {
  const method = options.method ?? 'GET'
  const normalized = normalizePath(path)

  if (normalized === '/auth/token/' && method === 'POST') {
    return previewTokens as T
  }

  if (normalized === '/auth/token/refresh/' && method === 'POST') {
    return previewRefresh as T
  }

  if (normalized === '/auth/status/' && method === 'GET') {
    return previewAuthStatus as T
  }

  if (normalized === '/me/profile/' && method === 'GET') {
    return getPreviewProfile() as T
  }

  if (normalized === '/me/profile/' && method === 'PATCH') {
    return handlePreviewProfilePatch(options.body) as T
  }

  if (normalized === '/me/password/last-updated/' && method === 'GET') {
    return getPreviewPasswordLastUpdated() as T
  }

  if (normalized === '/me/password/' && method === 'POST') {
    return handlePreviewPasswordChange(options.body) as T
  }

  if (normalized.startsWith('/manage-users/users/') && method === 'GET') {
    return handlePreviewManageUsersList(path) as T
  }

  if (normalized === '/manage-users/invitations/' && method === 'POST') {
    return handlePreviewInvitation(options.body) as T
  }

  const statusMatch = path.match(/^\/manage-users\/users\/(\d+)\/status\/?$/)
  if (statusMatch && method === 'PATCH') {
    return handlePreviewUserStatus(statusMatch[1], options.body) as T
  }

  if (normalized === '/calendar/activities/' && method === 'GET') {
    return handlePreviewCalendarActivities(path) as T
  }

  if (normalized === '/calendar/annotations/' && method === 'GET') {
    return handlePreviewCalendarAnnotations(path) as T
  }

  const activityDetailMatch = stripQueryString(path).match(/^\/calendar\/activities\/([^/]+)\/?$/)
  if (activityDetailMatch && method === 'GET') {
    return handlePreviewActivityDetail(activityDetailMatch[1]) as T
  }

  return undefined
}

function handlePreviewActivityDetail(activityIdRaw: string) {
  const activityId = decodeURIComponent(activityIdRaw)
  const detail = getPreviewCalendarActivityDetail(activityId)
  if (!detail) {
    throw new ApiError(404, 'Not found.', 'not_found')
  }
  return detail
}

function handlePreviewCalendarActivities(path: string) {
  const params = parseQueryFromPath(path)
  const start = params.get('start') ?? ''
  const end = params.get('end') ?? ''
  const activityType = params.get('activity_type')
  if (!start || !end) {
    throw new ApiError(400, 'start: This field is required.', 'invalid')
  }
  if (activityType && activityType !== 'content') {
    throw new ApiError(400, 'Unsupported activity_type.', 'invalid')
  }
  return getPreviewCalendarActivities(start, end, activityType === 'content' ? 'content' : undefined)
}

function handlePreviewCalendarAnnotations(path: string) {
  const params = parseQueryFromPath(path)
  const startDate = params.get('start_date') ?? ''
  const endDate = params.get('end_date') ?? ''
  if (!startDate || !endDate) {
    throw new ApiError(400, 'start_date: This field is required.', 'invalid')
  }
  return getPreviewCalendarAnnotations(startDate, endDate)
}

function parseQueryFromPath(path: string): URLSearchParams {
  const queryIndex = path.indexOf('?')
  if (queryIndex === -1) {
    return new URLSearchParams()
  }
  return new URLSearchParams(path.slice(queryIndex + 1))
}

function handlePreviewManageUsersList(path: string) {
  const params = parseQueryFromPath(path)
  try {
    return getPreviewManageUsersList(params)
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Invalid request.'
    if (message === 'Invalid status filter.') {
      throw new ApiError(400, 'Invalid status filter.', 'invalid')
    }
    if (message === 'Invalid page') {
      throw new ApiError(
        400,
        'Invalid page: must be a positive whole number (1, 2, 3, ...).',
        'invalid',
      )
    }
    if (message === 'Page out of range.') {
      throw new ApiError(400, 'Page out of range.', 'invalid')
    }
    throw new ApiError(400, message, 'invalid')
  }
}

function handlePreviewInvitation(body: unknown) {
  if (!body || typeof body !== 'object') {
    throw new ApiError(400, 'Invalid JSON object.', 'invalid')
  }
  const email = (body as { email?: unknown }).email
  if (typeof email !== 'string' || email.trim() === '') {
    throw new ApiError(400, 'email: This field may not be blank.', 'invalid')
  }
  if (!isValidEmail(email.trim())) {
    throw new ApiError(400, 'email: Enter a valid email address.', 'invalid')
  }
  try {
    return previewSubmitInvitation(email)
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Invitation submission failed.'
    if (message.includes('already exists')) {
      throw new ApiError(409, 'A user with that email already exists.', 'conflict')
    }
    if (message.includes('already pending')) {
      throw new ApiError(409, 'An invitation for that email is already pending.', 'conflict')
    }
    throw new ApiError(500, 'Invitation submission failed.', 'server_error')
  }
}

function handlePreviewUserStatus(userIdRaw: string, body: unknown) {
  if (!body || typeof body !== 'object') {
    throw new ApiError(400, 'Invalid JSON object.', 'invalid')
  }
  const status = (body as { status?: unknown }).status
  if (status !== 'active' && status !== 'inactive') {
    throw new ApiError(400, 'status: Invalid status.', 'invalid')
  }
  const userId = Number(userIdRaw)
  try {
    return previewManageUserStatusPatch(userId, status)
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Save failed.'
    if (message === 'User not found.') {
      throw new ApiError(404, 'User not found.', 'not_found')
    }
    if (message.includes('own account') || message.includes('last user-management')) {
      throw new ApiError(409, message, 'conflict')
    }
    throw new ApiError(500, 'User status save failed.', 'server_error')
  }
}

export function previewApiUnavailable(path: string, method: string): never {
  throw new ApiError(404, `No design-preview handler for ${method} ${path}.`, 'not_found')
}