const ACCESS_KEY = 'hoops_access_token'
const REFRESH_KEY = 'hoops_refresh_token'

export function getAccessToken() {
  return sessionStorage.getItem(ACCESS_KEY)
}

export function getRefreshToken() {
  return sessionStorage.getItem(REFRESH_KEY)
}

/**
 * @param {{ access: string, refresh: string }} tokens
 */
export function setTokens({ access, refresh }) {
  sessionStorage.setItem(ACCESS_KEY, access)
  sessionStorage.setItem(REFRESH_KEY, refresh)
}

export function setAccessToken(access) {
  sessionStorage.setItem(ACCESS_KEY, access)
}

export function clearTokens() {
  sessionStorage.removeItem(ACCESS_KEY)
  sessionStorage.removeItem(REFRESH_KEY)
}