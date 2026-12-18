import type {
  AuthStatusResponse,
  HealthResponse,
  TokenPairResponse,
  TokenRefreshResponse,
} from './types'

export const previewHealth: HealthResponse = {
  status: 'healthy',
  database: 'ok',
}

export const previewAuthStatus: AuthStatusResponse = {
  authenticated: true,
  user_id: 4,
  username: 'sam.rivera',
}

export const previewTokens: TokenPairResponse = {
  access: 'preview-access-token',
  refresh: 'preview-refresh-token',
}

export const previewRefresh: TokenRefreshResponse = {
  access: 'preview-access-token-refreshed',
}