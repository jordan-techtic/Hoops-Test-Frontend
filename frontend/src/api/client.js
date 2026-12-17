import { getApiPrefix } from '../config/env.js'
import { API_PATHS } from './paths.js'
import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  setAccessToken,
} from '../auth/tokenStorage.js'
import { ApiError, errorFromResponse } from './errors.js'

/** @type {Promise<string | null> | null} */
let refreshInFlight = null

/**
 * @param {string} refresh
 * @returns {Promise<string>}
 */
async function refreshAccessToken(refresh) {
  const response = await fetch(`${getApiPrefix()}${API_PATHS.auth.tokenRefresh}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ refresh }),
  })
  if (!response.ok) {
    clearTokens()
    throw await errorFromResponse(response)
  }
  const data = await response.json()
  if (typeof data.access !== 'string') {
    clearTokens()
    throw new ApiError(500, 'Invalid token refresh response.', 'server_error')
  }
  setAccessToken(data.access)
  return data.access
}

/**
 * @param {RequestInit & { path: string, auth?: boolean, retryOnUnauthorized?: boolean }} options
 */
export async function apiRequest({
  path,
  auth = true,
  retryOnUnauthorized = true,
  headers: initHeaders,
  ...init
}) {
  const headers = new Headers(initHeaders)
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json')
  }
  const hasJsonBody = init.body !== undefined && !(init.body instanceof FormData)
  if (hasJsonBody && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  if (auth) {
    const access = getAccessToken()
    if (access) {
      headers.set('Authorization', `Bearer ${access}`)
    }
  }

  const url = path.startsWith('http') ? path : `${getApiPrefix()}${path}`
  let response = await fetch(url, { ...init, headers })

  if (
    response.status === 401 &&
    auth &&
    retryOnUnauthorized &&
    path !== API_PATHS.auth.token &&
    path !== API_PATHS.auth.tokenRefresh
  ) {
    const refresh = getRefreshToken()
    if (refresh) {
      if (!refreshInFlight) {
        refreshInFlight = refreshAccessToken(refresh).finally(() => {
          refreshInFlight = null
        })
      }
      try {
        const newAccess = await refreshInFlight
        headers.set('Authorization', `Bearer ${newAccess}`)
        response = await fetch(url, { ...init, headers })
      } catch (err) {
        throw err
      }
    }
  }

  if (response.status === 204) {
    return null
  }

  if (!response.ok) {
    throw await errorFromResponse(response)
  }

  const contentType = response.headers.get('Content-Type') || ''
  if (contentType.includes('application/json')) {
    return response.json()
  }
  return response.text()
}

export function apiGet(path, options = {}) {
  return apiRequest({ ...options, path, method: 'GET' })
}

export function apiPost(path, body, options = {}) {
  return apiRequest({
    ...options,
    path,
    method: 'POST',
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

export function apiPatch(path, body, options = {}) {
  return apiRequest({
    ...options,
    path,
    method: 'PATCH',
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

export function apiDelete(path, options = {}) {
  return apiRequest({ ...options, path, method: 'DELETE' })
}