export type ApiErrorBody = {
  detail: string
  code: string
}

export type HealthResponse = {
  status: 'healthy' | 'degraded'
  database: 'ok' | 'unavailable'
}

export type TokenPairResponse = {
  access: string
  refresh: string
}

export type TokenRefreshResponse = {
  access: string
}

export type AuthStatusResponse = {
  authenticated: boolean
  user_id: number
  username: string
}