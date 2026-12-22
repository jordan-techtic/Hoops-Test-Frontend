import { getApiRoot, isDesignPreview } from '../config/env'
import { previewApiUnavailable, resolvePreviewJson } from './preview'
import {
  clearTokens,
  readAccessToken,
  readRefreshToken,
  writeAccessToken,
  writeTokens,
} from '../auth/tokenStorage'
import { ApiError, parseApiError } from './errors'
import type { TokenPairResponse, TokenRefreshResponse } from './types'

export type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
  body?: unknown
  auth?: boolean
  headers?: Record<string, string>
  signal?: AbortSignal
  /** Allow resolving successful responses even when the session generation changed during the request. */
  allowSuccessDespiteSessionChange?: boolean
}

let refreshInFlight: Promise<string | null> | null = null
let authSessionGeneration = 0
let refreshAbortController: AbortController | null = null

const sessionInvalidatedListeners = new Set<() => void>()

export function getAuthSessionGeneration(): number {
  return authSessionGeneration
}

export function registerSessionInvalidatedListener(listener: () => void): () => void {
  sessionInvalidatedListeners.add(listener)
  return () => {
    sessionInvalidatedListeners.delete(listener)
  }
}

function beginNewAuthSession(): void {
  authSessionGeneration += 1
  if (refreshAbortController) {
    refreshAbortController.abort()
    refreshAbortController = null
  }
  refreshInFlight = null
}

function invalidateSession(): void {
  clearTokens()
  beginNewAuthSession()
  for (const listener of sessionInvalidatedListeners) {
    listener()
  }
}

async function refreshAccessToken(capturedGeneration: number): Promise<string | null> {
  if (capturedGeneration !== authSessionGeneration) {
    return null
  }

  const refresh = readRefreshToken()
  const refreshAtStart = refresh
  if (!refresh) {
    if (capturedGeneration === authSessionGeneration) {
      invalidateSession()
    }
    return null
  }

  const controller = new AbortController()
  refreshAbortController = controller

  try {
    const response = await fetch(`${getApiRoot()}/auth/token/refresh/`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ refresh }),
      signal: controller.signal,
    })

    if (capturedGeneration !== authSessionGeneration) {
      return null
    }

    if (!response.ok) {
      if (
        capturedGeneration === authSessionGeneration &&
        readRefreshToken() === refreshAtStart
      ) {
        invalidateSession()
      }
      return null
    }

    const data = (await response.json()) as TokenRefreshResponse

    if (
      capturedGeneration !== authSessionGeneration ||
      readRefreshToken() !== refreshAtStart
    ) {
      return null
    }

    writeAccessToken(data.access)
    return data.access
  } catch (error: unknown) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      return null
    }
    if (
      capturedGeneration === authSessionGeneration &&
      readRefreshToken() === refreshAtStart
    ) {
      invalidateSession()
    }
    return null
  } finally {
    if (refreshAbortController === controller) {
      refreshAbortController = null
    }
  }
}

function enqueueRefresh(capturedGeneration: number): Promise<string | null> {
  if (capturedGeneration !== authSessionGeneration) {
    return Promise.resolve(null)
  }
  if (!refreshInFlight) {
    refreshInFlight = refreshAccessToken(capturedGeneration).finally(() => {
      refreshInFlight = null
    })
  }
  return refreshInFlight.then((token) =>
    capturedGeneration === authSessionGeneration ? token : null,
  )
}

function handleAuthenticatedUnauthorized(
  requestSession: number,
  response: Response,
  options: { afterRefreshAttempt?: boolean } = {},
): void {
  if (response.status !== 401 || requestSession !== authSessionGeneration) {
    return
  }
  if (!readRefreshToken()) {
    invalidateSession()
    return
  }
  if (options.afterRefreshAttempt) {
    invalidateSession()
  }
}

async function retryAfterRefresh(
  requestSession: number,
  path: string,
  options: RequestOptions,
  _accessToken: string | null,
): Promise<Response> {
  if (requestSession !== authSessionGeneration) {
    return new Response('', { status: 401 })
  }
  if (!readRefreshToken()) {
    handleAuthenticatedUnauthorized(requestSession, new Response('', { status: 401 }))
    return new Response('', { status: 401 })
  }

  const newAccess = await enqueueRefresh(requestSession)
  if (requestSession !== authSessionGeneration) {
    return new Response('', { status: 401 })
  }
  if (!newAccess) {
    return new Response('', { status: 401 })
  }
  return performFetch(path, options, newAccess)
}

export function resetRefreshQueue(): void {
  beginNewAuthSession()
}

function isFormDataBody(body: unknown): body is FormData {
  return typeof FormData !== 'undefined' && body instanceof FormData
}

async function performFetch(path: string, options: RequestOptions, accessToken: string | null) {
  const method = options.method ?? 'GET'
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...options.headers,
  }

  let body: BodyInit | undefined
  if (isFormDataBody(options.body)) {
    delete headers['Content-Type']
    body = options.body
  } else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(options.body)
  }

  const authRequired = options.auth ?? true
  if (authRequired && accessToken) {
    headers.Authorization = `Bearer ${accessToken}`
  }

  return fetch(`${getApiRoot()}${path}`, {
    method,
    credentials: 'include',
    headers,
    body,
    signal: options.signal,
  })
}

export async function apiBinaryRequest(pathOrUrl: string, options: RequestOptions = {}): Promise<Blob> {
  if (isDesignPreview()) {
    previewApiUnavailable(pathOrUrl, options.method ?? 'GET')
  }

  const requestSession = getAuthSessionGeneration()
  const authRequired = options.auth ?? true
  let accessToken = authRequired ? readAccessToken() : null
  const url = pathOrUrl.startsWith('http') ? pathOrUrl : `${getApiRoot()}${pathOrUrl}`

  let response = await fetch(url, {
    method: options.method ?? 'GET',
    credentials: 'include',
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    signal: options.signal,
  })

  if (response.status === 401 && authRequired && requestSession === authSessionGeneration) {
    if (readRefreshToken()) {
      const refreshed = await enqueueRefresh(requestSession)
      if (requestSession === authSessionGeneration && refreshed) {
        response = await fetch(url, {
          method: options.method ?? 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${refreshed}` },
          signal: options.signal,
        })
      }
    } else {
      handleAuthenticatedUnauthorized(requestSession, response)
    }
  }

  if (!response.ok) {
    if (requestSession !== authSessionGeneration) {
      throw new ApiError(
        401,
        'This request was cancelled because your session changed.',
        'session_obsolete',
      )
    }
    handleAuthenticatedUnauthorized(requestSession, response, { afterRefreshAttempt: true })
    throw await parseApiError(response)
  }

  return response.blob()
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  if (isDesignPreview()) {
    const preview = await Promise.resolve(resolvePreviewJson<T>(path, options))
    if (preview !== undefined) {
      return preview
    }
    previewApiUnavailable(path, options.method ?? 'GET')
  }

  const requestSession = getAuthSessionGeneration()
  const authRequired = options.auth ?? true
  let accessToken = authRequired ? readAccessToken() : null

  let response = await performFetch(path, options, accessToken)

  if (response.status === 401 && authRequired && requestSession === authSessionGeneration) {
    if (readRefreshToken()) {
      response = await retryAfterRefresh(requestSession, path, options, accessToken)
    } else {
      handleAuthenticatedUnauthorized(requestSession, response)
    }
  }

  if (!response.ok) {
    if (requestSession !== authSessionGeneration) {
      throw new ApiError(401, 'This request was cancelled because your session changed.', 'session_obsolete')
    }
    handleAuthenticatedUnauthorized(requestSession, response, { afterRefreshAttempt: true })
    throw await parseApiError(response)
  }

  if (
    requestSession !== authSessionGeneration &&
    !options.allowSuccessDespiteSessionChange
  ) {
    throw new ApiError(401, 'This request was cancelled because your session changed.', 'session_obsolete')
  }

  if (response.status === 204) {
    return undefined as T
  }

  return (await response.json()) as T
}

export async function loginWithPassword(username: string, password: string): Promise<TokenPairResponse> {
  const data = await apiRequest<TokenPairResponse>('/auth/token/', {
    method: 'POST',
    auth: false,
    body: { username, password },
  })
  writeTokens(data.access, data.refresh)
  beginNewAuthSession()
  return data
}

export function logoutLocal(): void {
  clearTokens()
  beginNewAuthSession()
}

export { ApiError }