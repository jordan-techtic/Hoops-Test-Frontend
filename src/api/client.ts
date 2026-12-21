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

function enqueueRefresh(): Promise<string | null> {
  const generation = authSessionGeneration
  if (!refreshInFlight) {
    refreshInFlight = refreshAccessToken(generation).finally(() => {
      refreshInFlight = null
    })
  }
  return refreshInFlight
}

export function resetRefreshQueue(): void {
  beginNewAuthSession()
}

async function performFetch(path: string, options: RequestOptions, accessToken: string | null) {
  const method = options.method ?? 'GET'
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...options.headers,
  }

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }

  const authRequired = options.auth ?? true
  if (authRequired && accessToken) {
    headers.Authorization = `Bearer ${accessToken}`
  }

  return fetch(`${getApiRoot()}${path}`, {
    method,
    credentials: 'include',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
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

  if (response.status === 401 && authRequired && readRefreshToken()) {
    if (requestSession !== getAuthSessionGeneration()) {
      throw await parseApiError(response)
    }
    const newAccess = await enqueueRefresh()
    if (newAccess && requestSession === getAuthSessionGeneration()) {
      accessToken = newAccess
      response = await fetch(url, {
        method: options.method ?? 'GET',
        credentials: 'include',
        headers: { Authorization: `Bearer ${accessToken}` },
        signal: options.signal,
      })
    }
  }

  if (!response.ok) {
    if (
      response.status === 401 &&
      authRequired &&
      getAuthSessionGeneration() === requestSession &&
      readRefreshToken()
    ) {
      invalidateSession()
    }
    throw await parseApiError(response)
  }

  return response.blob()
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  if (isDesignPreview()) {
    const preview = resolvePreviewJson<T>(path, options)
    if (preview !== undefined) {
      return preview
    }
    previewApiUnavailable(path, options.method ?? 'GET')
  }

  const requestSession = getAuthSessionGeneration()
  const authRequired = options.auth ?? true
  let accessToken = authRequired ? readAccessToken() : null

  let response = await performFetch(path, options, accessToken)

  if (response.status === 401 && authRequired && readRefreshToken()) {
    if (requestSession !== getAuthSessionGeneration()) {
      throw await parseApiError(response)
    }
    const newAccess = await enqueueRefresh()
    if (newAccess && requestSession === getAuthSessionGeneration()) {
      accessToken = newAccess
      response = await performFetch(path, options, accessToken)
    }
  }

  if (!response.ok) {
    if (
      response.status === 401 &&
      authRequired &&
      getAuthSessionGeneration() === requestSession &&
      readRefreshToken()
    ) {
      invalidateSession()
    }
    throw await parseApiError(response)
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