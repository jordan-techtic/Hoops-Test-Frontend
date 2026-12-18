import { ApiError } from './errors'
import {
  previewAuthStatus,
  previewRefresh,
  previewTokens,
} from './previewData'
type PreviewRequest = {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
}

function normalizePath(path: string): string {
  const withLeading = path.startsWith('/') ? path : `/${path}`
  return withLeading.endsWith('/') ? withLeading : `${withLeading}/`
}

export function resolvePreviewJson<T>(
  path: string,
  options: PreviewRequest,
): T | undefined {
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

  return undefined
}

export function previewApiUnavailable(path: string, method: string): never {
  throw new ApiError(
    404,
    `No design-preview handler for ${method} ${path}.`,
    'not_found',
  )
}