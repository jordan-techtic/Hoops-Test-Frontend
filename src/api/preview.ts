import { ApiError } from './errors'
import {
  applyPreviewProfilePatch,
  getPreviewPasswordLastUpdated,
  getPreviewProfile,
  previewAuthStatus,
  previewPasswordChangeSuccess,
  previewRefresh,
  previewTokens,
} from './previewData'
import type { ProfilePatchBody } from './types'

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

  return undefined
}

export function previewApiUnavailable(path: string, method: string): never {
  throw new ApiError(404, `No design-preview handler for ${method} ${path}.`, 'not_found')
}