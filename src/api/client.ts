import { getApiRoot } from '../config/env'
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

async function refreshAccessToken(): Promise<string | null> {
  const refresh = readRefreshToken()
  if (!refresh) {
    clearTokens()
    return null
  }

  const response = await fetch(`${getApiRoot()}/auth/token/refresh/`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ refresh }),
  })

  if (!response.ok) {
    clearTokens()
    return null
  }

  const data = (await response.json()) as TokenRefreshResponse
  writeAccessToken(data.access)
  return data.access
}

function enqueueRefresh(): Promise<string | null> {
  if (!refreshInFlight) {
    refreshInFlight = refreshAccessToken().finally(() => {
      refreshInFlight = null
    })
  }
  return refreshInFlight
}

export function resetRefreshQueue(): void {
  refreshInFlight = null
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

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const authRequired = options.auth ?? true
  let accessToken = authRequired ? readAccessToken() : null

  let response = await performFetch(path, options, accessToken)

  if (response.status === 401 && authRequired && readRefreshToken()) {
    const newAccess = await enqueueRefresh()
    if (newAccess) {
      accessToken = newAccess
      response = await performFetch(path, options, accessToken)
    }
  }

  if (!response.ok) {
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
  return data
}

export function logoutLocal(): void {
  clearTokens()
  resetRefreshQueue()
}

export type BlobRequestOptions = {
  signal?: AbortSignal
  accept?: string
}

export async function apiFetchBlob(
  url: string,
  options: BlobRequestOptions = {},
): Promise<Blob> {
  const accept = options.accept ?? 'image/*'
  let accessToken = readAccessToken()

  async function attempt(token: string | null) {
    const headers: Record<string, string> = { Accept: accept }
    if (token) {
      headers.Authorization = `Bearer ${token}`
    }
    return fetch(url, {
      method: 'GET',
      credentials: 'include',
      headers,
      signal: options.signal,
    })
  }

  let response = await attempt(accessToken)

  if (response.status === 401 && readRefreshToken()) {
    const newAccess = await enqueueRefresh()
    if (newAccess) {
      accessToken = newAccess
      response = await attempt(accessToken)
    }
  }

  if (!response.ok) {
    throw await parseApiError(response)
  }

  return response.blob()
}

export { ApiError }