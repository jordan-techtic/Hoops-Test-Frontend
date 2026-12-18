const ACCESS_KEY = 'hoops.auth.access'
const REFRESH_KEY = 'hoops.auth.refresh'

export function readAccessToken(): string | null {
  return sessionStorage.getItem(ACCESS_KEY)
}

export function readRefreshToken(): string | null {
  return sessionStorage.getItem(REFRESH_KEY)
}

export function writeTokens(access: string, refresh: string): void {
  sessionStorage.setItem(ACCESS_KEY, access)
  sessionStorage.setItem(REFRESH_KEY, refresh)
}

export function writeAccessToken(access: string): void {
  sessionStorage.setItem(ACCESS_KEY, access)
}

export function clearTokens(): void {
  sessionStorage.removeItem(ACCESS_KEY)
  sessionStorage.removeItem(REFRESH_KEY)
}