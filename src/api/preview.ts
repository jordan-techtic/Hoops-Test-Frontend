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
import {
  getPreviewHolidaysList,
  previewCreateHoliday,
  previewDeleteHoliday,
  previewImportHolidays,
  previewPatchHoliday,
  previewPatchHolidayStatus,
} from './previewHolidays'
import {
  getPreviewActivityTypesList,
  getPreviewCategoriesList,
  previewCreateActivityType,
  previewCreateCategory,
  previewDeleteActivityType,
  previewDeleteCategory,
  previewPatchActivityType,
  previewPatchActivityTypeStatus,
  previewPatchCategory,
  previewPatchCategoryStatus,
} from './previewActivityTypes'
import type {
  ActivityTypeCreateBody,
  ActivityTypePatchBody,
  CategoryCreateBody,
  CategoryPatchBody,
  HolidayCreateBody,
  HolidayPatchBody,
  ProfilePatchBody,
} from './types'

type PreviewRequest = {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
  body?: unknown
}

function normalizePath(path: string): string {
  const withLeading = path.startsWith('/') ? path : `/${path}`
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

export function resolvePreviewJson<T>(path: string, options: PreviewRequest): T | Promise<T> | undefined {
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

  if (method === 'GET' && path.startsWith('/calendar/activities/')) {
    if (path.includes('?')) {
      return handlePreviewCalendarActivities(path) as T
    }
    const activityDetailMatch = path.match(/^\/calendar\/activities\/([^/]+)\/?$/)
    if (activityDetailMatch) {
      return handlePreviewCalendarActivityDetail(activityDetailMatch[1]) as T
    }
  }

  if (normalized.startsWith('/calendar/annotations/') && method === 'GET') {
    return handlePreviewCalendarAnnotations(path) as T
  }

  const holidayPreview = handlePreviewHolidays(path, method, options.body)
  if (holidayPreview !== undefined) {
    return holidayPreview as T
  }

  const activityPreview = handlePreviewActivityTypes(path, method, options.body)
  if (activityPreview !== undefined) {
    return activityPreview as T
  }

  return undefined
}

function handlePreviewHolidays(path: string, method: string, body: unknown) {
  const pathOnly = path.split('?')[0] ?? path
  const normalizedHoliday = normalizePath(pathOnly)

  if (normalizedHoliday === '/management/holidays/' && method === 'GET') {
    return handlePreviewHolidaysList(path)
  }

  if (normalizedHoliday === '/management/holidays/' && method === 'POST') {
    return handlePreviewHolidayCreate(body)
  }

  if (normalizedHoliday === '/management/holidays/import/' && method === 'POST') {
    return handlePreviewHolidayImport(body)
  }

  const statusMatch = pathOnly.match(/^\/management\/holidays\/(\d+)\/status\/?$/)
  if (statusMatch && method === 'PATCH') {
    return handlePreviewHolidayStatus(statusMatch[1], body)
  }

  const itemMatch = pathOnly.match(/^\/management\/holidays\/(\d+)\/?$/)
  if (itemMatch && method === 'PATCH') {
    return handlePreviewHolidayPatch(itemMatch[1], body)
  }
  if (itemMatch && method === 'DELETE') {
    previewDeleteHoliday(Number(itemMatch[1]))
    return null
  }

  return undefined
}

function handlePreviewCalendarActivities(path: string) {
  const params = parseQueryFromPath(path)
  const start = params.get('start')
  const end = params.get('end')
  const activityType = params.get('activity_type') ?? undefined
  if (!start || !end) {
    throw new ApiError(400, 'start: This field is required.', 'invalid')
  }
  try {
    return getPreviewCalendarActivities(start, end, activityType ?? undefined)
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Invalid request.'
    if (message.includes('Unsupported activity_type')) {
      throw new ApiError(400, 'Unsupported activity_type.', 'invalid')
    }
    throw new ApiError(400, message, 'invalid')
  }
}

function handlePreviewCalendarActivityDetail(activityId: string) {
  try {
    return getPreviewCalendarActivityDetail(decodeURIComponent(activityId))
  } catch {
    throw new ApiError(404, 'Not found.', 'not_found')
  }
}

function handlePreviewCalendarAnnotations(path: string) {
  const params = parseQueryFromPath(path)
  const startDate = params.get('start_date')
  const endDate = params.get('end_date')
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

function handlePreviewActivityTypes(path: string, method: string, body: unknown) {
  const pathOnly = path.split('?')[0] ?? path
  const normalized = normalizePath(pathOnly)

  if (normalized === '/management/categories/' && method === 'GET') {
    return handlePreviewCategoriesList(path)
  }

  if (normalized === '/management/categories/' && method === 'POST') {
    return handlePreviewCategoryCreate(body)
  }

  const categoryStatusMatch = pathOnly.match(/^\/management\/categories\/(\d+)\/status\/?$/)
  if (categoryStatusMatch && method === 'PATCH') {
    return handlePreviewCategoryStatus(categoryStatusMatch[1], body)
  }

  const categoryItemMatch = pathOnly.match(/^\/management\/categories\/(\d+)\/?$/)
  if (categoryItemMatch && method === 'PATCH') {
    return handlePreviewCategoryPatch(categoryItemMatch[1], body)
  }
  if (categoryItemMatch && method === 'DELETE') {
    previewDeleteCategory(Number(categoryItemMatch[1]))
    return null
  }

  if (normalized === '/management/activity-types/' && method === 'GET') {
    return handlePreviewActivityTypesList(path)
  }

  if (normalized === '/management/activity-types/' && method === 'POST') {
    return handlePreviewActivityTypeCreate(body)
  }

  const statusMatch = pathOnly.match(/^\/management\/activity-types\/(\d+)\/status\/?$/)
  if (statusMatch && method === 'PATCH') {
    return handlePreviewActivityTypeStatus(statusMatch[1], body)
  }

  const itemMatch = pathOnly.match(/^\/management\/activity-types\/(\d+)\/?$/)
  if (itemMatch && method === 'PATCH') {
    return handlePreviewActivityTypePatch(itemMatch[1], body)
  }
  if (itemMatch && method === 'DELETE') {
    previewDeleteActivityType(Number(itemMatch[1]))
    return null
  }

  return undefined
}

function handlePreviewCategoryCreate(body: unknown) {
  if (!body || typeof body !== 'object' || body instanceof FormData) {
    throw new ApiError(400, 'Invalid JSON object.', 'invalid')
  }
  const data = body as CategoryCreateBody
  return previewCreateCategory({
    name: typeof data.name === 'string' ? data.name : '',
    description: typeof data.description === 'string' ? data.description : '',
  })
}

function handlePreviewCategoryPatch(idRaw: string, body: unknown) {
  if (!body || typeof body !== 'object' || body instanceof FormData) {
    throw new ApiError(400, 'Invalid JSON object.', 'invalid')
  }
  return previewPatchCategory(Number(idRaw), body as CategoryPatchBody)
}

function handlePreviewCategoryStatus(idRaw: string, body: unknown) {
  if (!body || typeof body !== 'object' || body instanceof FormData) {
    throw new ApiError(400, 'Invalid JSON object.', 'invalid')
  }
  const status = (body as { status?: unknown }).status
  if (typeof status !== 'boolean') {
    throw new ApiError(400, 'status: Invalid status.', 'invalid')
  }
  return previewPatchCategoryStatus(Number(idRaw), status)
}

function handlePreviewCategoriesList(path: string) {
  const params = parseQueryFromPath(path)
  try {
    return getPreviewCategoriesList(params)
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Invalid request.'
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
    if (message === 'Invalid filter.') {
      throw new ApiError(400, 'Invalid filter.', 'invalid')
    }
    throw new ApiError(400, message, 'invalid')
  }
}

function handlePreviewActivityTypesList(path: string) {
  const params = parseQueryFromPath(path)
  try {
    return getPreviewActivityTypesList(params)
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Invalid request.'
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

function handlePreviewActivityTypeCreate(body: unknown) {
  if (!body || typeof body !== 'object' || body instanceof FormData) {
    throw new ApiError(400, 'Invalid JSON object.', 'invalid')
  }
  const data = body as ActivityTypeCreateBody
  return previewCreateActivityType({
    name: typeof data.name === 'string' ? data.name : '',
    description: typeof data.description === 'string' ? data.description : '',
    icon: typeof data.icon === 'string' ? data.icon : '',
    color: typeof data.color === 'string' ? data.color : '',
    category_id: typeof data.category_id === 'number' ? data.category_id : Number.NaN,
  })
}

function handlePreviewActivityTypePatch(idRaw: string, body: unknown) {
  if (!body || typeof body !== 'object' || body instanceof FormData) {
    throw new ApiError(400, 'Invalid JSON object.', 'invalid')
  }
  return previewPatchActivityType(Number(idRaw), body as ActivityTypePatchBody)
}

function handlePreviewActivityTypeStatus(idRaw: string, body: unknown) {
  if (!body || typeof body !== 'object' || body instanceof FormData) {
    throw new ApiError(400, 'Invalid JSON object.', 'invalid')
  }
  const status = (body as { status?: unknown }).status
  if (typeof status !== 'boolean') {
    throw new ApiError(400, 'status: Invalid status.', 'invalid')
  }
  return previewPatchActivityTypeStatus(Number(idRaw), status)
}

function handlePreviewHolidaysList(path: string) {
  const params = parseQueryFromPath(path)
  try {
    return getPreviewHolidaysList(params)
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Invalid request.'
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

function handlePreviewHolidayCreate(body: unknown) {
  if (!body || typeof body !== 'object' || body instanceof FormData) {
    throw new ApiError(400, 'Invalid JSON object.', 'invalid')
  }
  const data = body as HolidayCreateBody
  return previewCreateHoliday({
    name: typeof data.name === 'string' ? data.name : '',
    start_date: typeof data.start_date === 'string' ? data.start_date : '',
    end_date: typeof data.end_date === 'string' ? data.end_date : '',
  })
}

function handlePreviewHolidayPatch(idRaw: string, body: unknown) {
  if (!body || typeof body !== 'object' || body instanceof FormData) {
    throw new ApiError(400, 'Invalid JSON object.', 'invalid')
  }
  return previewPatchHoliday(Number(idRaw), body as HolidayPatchBody)
}

function handlePreviewHolidayStatus(idRaw: string, body: unknown) {
  if (!body || typeof body !== 'object' || body instanceof FormData) {
    throw new ApiError(400, 'Invalid JSON object.', 'invalid')
  }
  const status = (body as { status?: unknown }).status
  if (typeof status !== 'boolean') {
    throw new ApiError(400, 'status: Invalid status.', 'invalid')
  }
  return previewPatchHolidayStatus(Number(idRaw), status)
}

async function handlePreviewHolidayImport(body: unknown) {
  if (!(body instanceof FormData)) {
    throw new ApiError(400, 'Invalid JSON object.', 'invalid')
  }
  const file = body.get('file')
  if (!(file instanceof File)) {
    throw new ApiError(400, 'file: This field is required.', 'invalid', undefined, {
      fieldErrors: { file: ['This field is required.'] },
    })
  }
  return previewImportHolidays(file)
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