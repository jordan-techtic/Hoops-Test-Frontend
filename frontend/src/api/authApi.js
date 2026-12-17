import { API_PATHS } from './paths.js'
import { apiGet, apiPost } from './client.js'

/**
 * @param {{ username: string, password: string }} credentials
 */
export function obtainToken(credentials) {
  return apiPost(API_PATHS.auth.token, credentials, { auth: false, retryOnUnauthorized: false })
}

/**
 * @param {string} refresh
 */
export function refreshToken(refresh) {
  return apiPost(API_PATHS.auth.tokenRefresh, { refresh }, { auth: false, retryOnUnauthorized: false })
}

export function fetchAuthStatus() {
  return apiGet(API_PATHS.auth.status)
}

export function fetchHealth() {
  return apiGet(API_PATHS.health, { auth: false, retryOnUnauthorized: false })
}